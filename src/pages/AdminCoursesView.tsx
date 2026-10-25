import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import { Course, Module, LessonItem } from '../types.ts';
import { Modal } from '../components/Modal.tsx';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  Layers,
  Video,
  Code2,
  CheckCircle2,
  Eye,
  EyeOff,
  Upload,
  UploadCloud,
  FileText,
  File,
  Check,
  Link,
  Sparkles,
  Film,
  Image as ImageIcon,
  Presentation,
  Paperclip,
  Download,
  FileArchive,
  FileSpreadsheet
} from 'lucide-react';
import { formatLessonContent } from '../utils/contentFormatter.ts';

export const AdminCoursesView: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = usePlatform();

  // Course Modal state
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseForm, setCourseForm] = useState({
    title: '',
    description: '',
    level: 'beginner',
    thumbnail: '',
    is_published: true
  });
  const [courseThumbUploading, setCourseThumbUploading] = useState(false);

  // Module Modal state
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [targetCourseId, setTargetCourseId] = useState('');
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [moduleForm, setModuleForm] = useState({
    title: '',
    description: '',
    is_published: true
  });

  // Lesson Modal state
  const [showLessonModal, setShowLessonModal] = useState(false);
  const [targetModuleId, setTargetModuleId] = useState('');
  const [editingLesson, setEditingLesson] = useState<LessonItem | null>(null);
  const [videoMode, setVideoMode] = useState<'upload' | 'link'>('upload');
  const [lessonForm, setLessonForm] = useState<{
    title: string;
    description: string;
    content_rich: string;
    video_url: string;
    duration_minutes: number;
    starter_code: string;
    code_language: string;
    is_published: boolean;
    resources: Array<{ id: string; title: string; file_url: string; file_type: string; file_size: number }>;
  }>({
    title: '',
    description: '',
    content_rich: '',
    video_url: '',
    duration_minutes: 15,
    starter_code: '',
    code_language: 'python',
    is_published: true,
    resources: []
  });
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState('');
  const [isVideoDragging, setIsVideoDragging] = useState(false);
  const videoDragCounter = useRef(0);

  // Attachments (PDF / PPTX / Docs) upload state
  const [attachmentUploading, setAttachmentUploading] = useState(false);
  const [attachmentProgress, setAttachmentProgress] = useState('');
  const [isAttachmentDragging, setIsAttachmentDragging] = useState(false);
  const attachmentDragCounter = useRef(0);

  // Lesson Content editor tab & formatting helper
  const [contentTab, setContentTab] = useState<'write' | 'preview'>('write');
  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);

  const insertFormatSnippet = (prefix: string, suffix: string = '', defaultVal: string = '') => {
    const textarea = contentTextareaRef.current;
    if (!textarea) {
      setLessonForm(prev => ({
        ...prev,
        content_rich: (prev.content_rich ? prev.content_rich + '\n\n' : '') + prefix + defaultVal + suffix
      }));
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = lessonForm.content_rich || '';
    const selectedText = currentText.substring(start, end) || defaultVal;
    const replacement = prefix + selectedText + suffix;

    const newText = currentText.substring(0, start) + replacement + currentText.substring(end);
    setLessonForm(prev => ({ ...prev, content_rich: newText }));

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selectedText.length);
    }, 50);
  };

  // Load courses
  const loadCourses = async () => {
    setLoading(true);
    const res = await api.getAdminCourses();
    if (res.success && res.data) {
      setCourses(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadCourses();
  }, []);

  // Upload Video Handler (from file select or drag & drop)
  const handleUploadVideoFile = async (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('video/') && !file.name.match(/\.(mp4|webm|mov|mkv|avi|m4v)$/i)) {
      toast('يرجى اختيار ملف فيديو صالح (MP4, WebM, MOV)', 'error');
      return;
    }

    setVideoUploading(true);
    setVideoUploadProgress(`جاري رفع الفيديو: ${file.name} (${Math.round(file.size / (1024 * 1024))} MB)...`);

    const formData = new FormData();
    formData.append('file', file);

    const res = await api.uploadFile(formData);
    setVideoUploading(false);
    setVideoUploadProgress('');

    if (res.success && res.data) {
      setLessonForm(prev => ({ ...prev, video_url: res.data.url }));
      toast('تم رفع فيديو الدرس بنجاح!', 'success');
    } else {
      toast(res.error || 'فشل رفع الفيديو', 'error');
    }
  };

  // Upload Attachment (PDF, PPTX, DOCX, ZIP, etc.) Handler
  const handleUploadAttachmentFile = async (file: File) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || 'file';

    setAttachmentUploading(true);
    setAttachmentProgress(`جاري رفع الملف: ${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)...`);

    const formData = new FormData();
    formData.append('file', file);

    const res = await api.uploadFile(formData);
    setAttachmentUploading(false);
    setAttachmentProgress('');

    if (res.success && res.data) {
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      const newResource = {
        id: 'res_' + Math.random().toString(36).substring(2, 9),
        title: cleanTitle,
        file_url: res.data.url,
        file_type: ext,
        file_size: file.size
      };

      setLessonForm(prev => ({
        ...prev,
        resources: [...(prev.resources || []), newResource]
      }));
      toast(`تم رفع الملف (${file.name}) بنجاح وإضافته للدرس!`, 'success');
    } else {
      toast(res.error || 'فشل رفع الملف', 'error');
    }
  };

  // Upload Course Thumbnail Handler
  const handleUploadCourseThumb = async (file: File) => {
    if (!file) return;
    setCourseThumbUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    const res = await api.uploadFile(formData);
    setCourseThumbUploading(false);

    if (res.success && res.data) {
      setCourseForm(prev => ({ ...prev, thumbnail: res.data.url }));
      toast('تم رفع صورة غلاف المسار بنجاح!', 'success');
    } else {
      toast(res.error || 'فشل رفع صورة الغلاف', 'error');
    }
  };

  // Video Drag & Drop Handlers
  const handleVideoDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    videoDragCounter.current += 1;
    setIsVideoDragging(true);
  };

  const handleVideoDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    videoDragCounter.current -= 1;
    if (videoDragCounter.current === 0) {
      setIsVideoDragging(false);
    }
  };

  const handleVideoDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleVideoDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsVideoDragging(false);
    videoDragCounter.current = 0;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUploadVideoFile(e.dataTransfer.files[0]);
    }
  };

  // Attachment (PDF / PPTX) Drag & Drop Handlers
  const handleAttachmentDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    attachmentDragCounter.current += 1;
    setIsAttachmentDragging(true);
  };

  const handleAttachmentDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    attachmentDragCounter.current -= 1;
    if (attachmentDragCounter.current === 0) {
      setIsAttachmentDragging(false);
    }
  };

  const handleAttachmentDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleAttachmentDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsAttachmentDragging(false);
    attachmentDragCounter.current = 0;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        handleUploadAttachmentFile(e.dataTransfer.files[i]);
      }
    }
  };

  // Course handlers
  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.title.trim()) {
      toast('عنوان المسار مطلوب', 'error');
      return;
    }

    if (editingCourse) {
      const res = await api.updateCourse(editingCourse.id, courseForm);
      if (res.success) {
        toast('تم تحديث المسار بنجاح', 'success');
        setShowCourseModal(false);
        loadCourses();
      } else {
        toast(res.error || 'فشل تحديث المسار', 'error');
      }
    } else {
      const res = await api.createCourse(courseForm);
      if (res.success) {
        toast('تم إنشاء المسار التدريبي بنجاح', 'success');
        setShowCourseModal(false);
        loadCourses();
      } else {
        toast(res.error || 'فشل إنشاء المسار التدريبي', 'error');
      }
    }
  };

  const handleDeleteCourse = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا المسار وجميع وحداته ودروسه؟')) return;
    const res = await api.deleteCourse(id);
    if (res.success) {
      toast('تم حذف المسار بنجاح', 'success');
      loadCourses();
    } else {
      toast(res.error || 'فشل حذف المسار', 'error');
    }
  };

  // Module handlers
  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleForm.title.trim()) return;

    if (editingModule) {
      const res = await api.updateModule(editingModule.id, moduleForm);
      if (res.success) {
        toast('تم تحديث الوحدة', 'success');
        setShowModuleModal(false);
        loadCourses();
      } else {
        toast(res.error || 'فشل تحديث الوحدة', 'error');
      }
    } else {
      const res = await api.createModule({
        course_id: targetCourseId,
        ...moduleForm
      });
      if (res.success) {
        toast('تم إضافة الوحدة', 'success');
        setShowModuleModal(false);
        loadCourses();
      } else {
        toast(res.error || 'فشل إضافة الوحدة', 'error');
      }
    }
  };

  const handleDeleteModule = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذه الوحدة؟')) return;
    const res = await api.deleteModule(id);
    if (res.success) {
      toast('تم حذف الوحدة', 'success');
      loadCourses();
    } else {
      toast(res.error || 'فشل حذف الوحدة', 'error');
    }
  };

  // Lesson handlers
  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonForm.title.trim()) {
      toast('يرجى كتابة عنوان الدرس', 'error');
      return;
    }

    if (editingLesson) {
      const res = await api.updateLesson(editingLesson.id, lessonForm);
      if (res.success) {
        toast('تم حفظ تعديلات الدرس', 'success');
        setShowLessonModal(false);
        loadCourses();
      } else {
        toast(res.error || 'فشل حفظ تعديلات الدرس', 'error');
      }
    } else {
      const res = await api.createLesson({
        course_id: targetCourseId,
        module_id: targetModuleId,
        ...lessonForm
      });
      if (res.success) {
        toast('تم إنشاء الدرس بنجاح', 'success');
        setShowLessonModal(false);
        loadCourses();
      } else {
        toast(res.error || 'فشل إنشاء الدرس', 'error');
      }
    }
  };

  const handleDeleteLesson = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا الدرس؟')) return;
    const res = await api.deleteLesson(id);
    if (res.success) {
      toast('تم حذف الدرس بنجاح', 'success');
      loadCourses();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-3">
            <BookOpen className="w-7 h-7 text-indigo-400" />
            <span>إدارة المناهج والمسارات والدروس والفيديوهات</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            إضافة المسارات والوحدات والدروس مع إمكانية سحب وإفلات الفيديوهات والملفات مباشرة من جهازك.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingCourse(null);
            setCourseForm({ title: '', description: '', level: 'beginner', thumbnail: '', is_published: true });
            setShowCourseModal(true);
          }}
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة مسار تدريبي جديد</span>
        </button>
      </div>

      {/* Courses List */}
      {loading ? (
        <div className="text-center py-16 text-slate-500 text-xs">جاري تحميل المناهج والمسارات...</div>
      ) : courses.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/50 border border-dashed border-slate-800 rounded-3xl p-8 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
            <BookOpen className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white mb-1">المنصة فارغة وجاهزة لإضافة محتواك الأول</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              ابدأ الآن بإنشاء أول مسار تدريبي، ثم أضف الوحدات والدروس وقم برفع مقاطع الفيديو والمواد العلمية بسحبها وإفلاتها مباشرة.
            </p>
          </div>
          <button
            onClick={() => {
              setEditingCourse(null);
              setCourseForm({ title: '', description: '', level: 'beginner', thumbnail: '', is_published: true });
              setShowCourseModal(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء أول مسار تدريبي الآن</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-slate-900/90 border border-slate-800 rounded-3xl overflow-hidden shadow-xl"
            >
              {/* Course Card Header */}
              <div className="p-6 border-b border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-950/40">
                <div className="flex items-start gap-4">
                  {course.thumbnail ? (
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-700 shrink-0 shadow"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
                      <BookOpen className="w-8 h-8" />
                    </div>
                  )}

                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                        {course.level === 'beginner' ? 'مبتدئ' : course.level === 'intermediate' ? 'متوسط' : 'متقدم'}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${course.is_published ? 'bg-emerald-950 text-emerald-400' : 'bg-slate-800 text-slate-400'}`}>
                        {course.is_published ? 'منشور' : 'مسودة'}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-white">{course.title}</h2>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1">{course.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setTargetCourseId(course.id);
                      setEditingModule(null);
                      setModuleForm({ title: '', description: '', is_published: true });
                      setShowModuleModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl text-xs font-bold transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة وحدة</span>
                  </button>

                  <button
                    onClick={() => {
                      setEditingCourse(course);
                      setCourseForm({
                        title: course.title,
                        description: course.description,
                        level: course.level,
                        thumbnail: course.thumbnail || '',
                        is_published: course.is_published
                      });
                      setShowCourseModal(true);
                    }}
                    className="p-2 text-slate-400 hover:text-white rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDeleteCourse(course.id)}
                    className="p-2 text-slate-400 hover:text-rose-400 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modules & Lessons */}
              <div className="p-6 space-y-4">
                {course.modules?.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-500">
                    لا توجد وحدات تعليمية بعد. اضغط "إضافة وحدة" للبدء.
                  </div>
                ) : (
                  course.modules?.map((mod) => (
                    <div key={mod.id} className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-850 pb-2.5">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-amber-400" />
                          <h3 className="font-bold text-white text-sm">{mod.title}</h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setTargetCourseId(course.id);
                              setTargetModuleId(mod.id);
                              setEditingLesson(null);
                              setLessonForm({
                                title: '',
                                description: '',
                                content_rich: '',
                                video_url: '',
                                duration_minutes: 15,
                                starter_code: '',
                                code_language: 'python',
                                is_published: true,
                                resources: []
                              });
                              setShowLessonModal(true);
                            }}
                            className="flex items-center gap-1 px-3 py-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 rounded-lg text-xs font-bold transition-all"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>إضافة درس</span>
                          </button>

                          <button
                            onClick={() => {
                              setTargetCourseId(course.id);
                              setEditingModule(mod);
                              setModuleForm({
                                title: mod.title,
                                description: mod.description || '',
                                is_published: mod.is_published
                              });
                              setShowModuleModal(true);
                            }}
                            className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-900 border border-slate-800"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDeleteModule(mod.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg bg-slate-900 border border-slate-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Lessons inside Module */}
                      <div className="space-y-2">
                        {mod.lessons?.length === 0 ? (
                          <div className="text-center py-3 text-[11px] text-slate-500">
                            لا توجد دروس في هذه الوحدة بعد.
                          </div>
                        ) : (
                          mod.lessons?.map((les) => (
                            <div
                              key={les.id}
                              className="flex items-center justify-between p-3 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-colors text-xs"
                            >
                              <div className="flex items-center gap-3">
                                {les.video_url ? (
                                  <Video className="w-4 h-4 text-rose-400" />
                                ) : (
                                  <FileText className="w-4 h-4 text-indigo-400" />
                                )}
                                <div>
                                  <span className="font-bold text-slate-200">{les.title}</span>
                                  {les.video_url && (
                                    <span className="mr-2 text-[10px] text-slate-500 font-mono">
                                      {les.video_url.startsWith('/uploads') ? 'فيديو مرفوع من الجهاز' : 'رابط فيديو'}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-slate-500">{les.duration_minutes} د</span>

                                <button
                                  onClick={() => {
                                    setTargetCourseId(course.id);
                                    setTargetModuleId(mod.id);
                                    setEditingLesson(les);
                                    setLessonForm({
                                      title: les.title,
                                      description: les.description || '',
                                      content_rich: les.content_rich || '',
                                      video_url: les.video_url || '',
                                      duration_minutes: les.duration_minutes || 15,
                                      starter_code: les.starter_code || '',
                                      code_language: les.code_language || 'python',
                                      is_published: les.is_published,
                                      resources: les.resources || []
                                    });
                                    setShowLessonModal(true);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-white rounded-lg bg-slate-950 border border-slate-800"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  onClick={() => handleDeleteLesson(les.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg bg-slate-950 border border-slate-800"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Course Modal with Thumbnail Drag & Drop */}
      <Modal
        isOpen={showCourseModal}
        onClose={() => setShowCourseModal(false)}
        title={editingCourse ? 'تعديل المسار التدريبي' : 'إضافة مسار تدريبي جديد'}
        maxWidth="xl"
      >
        <form onSubmit={handleSaveCourse} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">عنوان المسار:</label>
            <input
              type="text"
              value={courseForm.title}
              onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              placeholder="مثال: لغة بايثون الشاملة من الصفر للاحتراف"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">الوصف:</label>
            <textarea
              rows={3}
              value={courseForm.description}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-white"
              placeholder="وصف محتوى وأهداف هذا المسار..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">المستوى الأكاديمي:</label>
              <select
                value={courseForm.level}
                onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value as any })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              >
                <option value="beginner">مبتدئ</option>
                <option value="intermediate">متوسط</option>
                <option value="advanced">متقدم</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">صورة الغلاف (رفع من الجهاز أو رابط):</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={courseForm.thumbnail}
                  onChange={(e) => setCourseForm({ ...courseForm, thumbnail: e.target.value })}
                  className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-[11px]"
                  placeholder="رابط أو ارفع من الجهاز"
                />
                <label className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl cursor-pointer font-bold shrink-0 flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{courseThumbUploading ? '...' : 'رفع'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => e.target.files?.[0] && handleUploadCourseThumb(e.target.files[0])}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowCourseModal(false)}
              className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold shadow-md cursor-pointer"
            >
              حفظ المسار
            </button>
          </div>
        </form>
      </Modal>

      {/* Module Modal */}
      <Modal
        isOpen={showModuleModal}
        onClose={() => setShowModuleModal(false)}
        title={editingModule ? 'تعديل الوحدة التعليمية' : 'إضافة وحدة تعليمية جديدة'}
      >
        <form onSubmit={handleSaveModule} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">عنوان الوحدة:</label>
            <input
              type="text"
              value={moduleForm.title}
              onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              placeholder="مثال: الوحدة الأولى: البداية مع بايثون والمتغيرات"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">الوصف:</label>
            <textarea
              rows={2}
              value={moduleForm.description}
              onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-white"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowModuleModal(false)}
              className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold shadow-md cursor-pointer"
            >
              حفظ الوحدة
            </button>
          </div>
        </form>
      </Modal>

      {/* Lesson Modal with Drag & Drop Video & File Upload */}
      <Modal
        isOpen={showLessonModal}
        onClose={() => setShowLessonModal(false)}
        title={editingLesson ? 'تعديل بيانات ومحتوى الدرس' : 'إضافة درس جديد مع رفع الفيديو'}
        maxWidth="4xl"
      >
        <form onSubmit={handleSaveLesson} className="space-y-5 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">
              عنوان الدرس: <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={lessonForm.title}
              onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-indigo-500"
              placeholder="مثال: الدرس الأول: تثبيت البيئة وكتابة أول برنامج"
            />
          </div>

          {/* Video Upload Section with Drag & Drop */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-200 flex items-center gap-2">
                <Film className="w-4 h-4 text-rose-400" />
                <span>فيديو الدرس (سحب وإفلات أو رابط):</span>
              </label>

              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setVideoMode('upload')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                    videoMode === 'upload' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  رفع فيديو من الجهاز
                </button>
                <button
                  type="button"
                  onClick={() => setVideoMode('link')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                    videoMode === 'link' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  رابط يوتيوب / خارجي
                </button>
              </div>
            </div>

            {videoMode === 'upload' ? (
              // Drag & Drop Video Area
              <div
                onDragEnter={handleVideoDragEnter}
                onDragOver={handleVideoDragOver}
                onDragLeave={handleVideoDragLeave}
                onDrop={handleVideoDrop}
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
                  isVideoDragging
                    ? 'border-indigo-400 bg-indigo-950/40 shadow-xl'
                    : 'border-slate-700 bg-slate-900/60 hover:border-slate-600'
                }`}
              >
                {videoUploading ? (
                  <div className="flex flex-col items-center justify-center space-y-2 py-4">
                    <div className="w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
                    <span className="font-bold text-indigo-300">{videoUploadProgress}</span>
                  </div>
                ) : lessonForm.video_url ? (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-emerald-500/40 text-emerald-300">
                    <div className="flex items-center gap-2 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="line-clamp-1">الفيديو جاهز: {lessonForm.video_url}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLessonForm({ ...lessonForm, video_url: '' })}
                      className="text-rose-400 hover:underline text-[11px] font-bold shrink-0 mr-2"
                    >
                      إزالة الفيديو
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center space-y-2">
                    <UploadCloud className="w-8 h-8 text-indigo-400" />
                    <div>
                      <p className="font-bold text-white text-xs">
                        اسحب وأفلت ملف الفيديو هنا مباشرة (MP4, WebM, MOV)
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        سيتم حفظ الفيديو على الخادم وعرضه للطلاب داخل مشغل الفيديو المدمج
                      </p>
                    </div>
                    <label className="mt-2 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs cursor-pointer shadow">
                      <span>أو اختر فيديو من جهازك</span>
                      <input
                        type="file"
                        accept="video/*,.mp4,.webm,.mov,.mkv"
                        onChange={(e) => e.target.files?.[0] && handleUploadVideoFile(e.target.files[0])}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>
            ) : (
              // External Video Link Input
              <div>
                <input
                  type="text"
                  dir="ltr"
                  value={lessonForm.video_url}
                  onChange={(e) => setLessonForm({ ...lessonForm, video_url: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=... أو https://vimeo.com/..."
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">مدة الدرس (بالدقائق):</label>
              <input
                type="number"
                value={lessonForm.duration_minutes}
                onChange={(e) => setLessonForm({ ...lessonForm, duration_minutes: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">لغة الكود البرمجية للدرس:</label>
              <select
                value={lessonForm.code_language}
                onChange={(e) => setLessonForm({ ...lessonForm, code_language: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white"
              >
                <option value="python">بايثون (Python 3)</option>
                <option value="cpp">سي بلس بلس (C++)</option>
                <option value="javascript">جافاسكريبت (JavaScript)</option>
                <option value="html">HTML / Web</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block font-bold text-slate-300 text-xs sm:text-sm">محتوى الشرح والمادة العلمية:</label>
              
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setContentTab('write')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    contentTab === 'write'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ✏️ كتابة الشرح
                </button>
                <button
                  type="button"
                  onClick={() => setContentTab('preview')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                    contentTab === 'preview'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>معاينة حية</span>
                </button>
              </div>
            </div>

            {contentTab === 'write' ? (
              <div className="space-y-2">
                {/* Formatting Toolbar */}
                <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-900/90 border border-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => insertFormatSnippet('# ', '\n', 'عنوان رئيسي')}
                    className="px-2.5 py-1 text-xs font-bold bg-slate-950 hover:bg-slate-800 text-indigo-400 hover:text-indigo-300 border border-slate-800 rounded-lg transition-all"
                    title="إضافة عنوان رئيسي"
                  >
                    H1 رئيسي
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatSnippet('## ', '\n', 'عنوان فرعي')}
                    className="px-2.5 py-1 text-xs font-bold bg-slate-950 hover:bg-slate-800 text-indigo-400 hover:text-indigo-300 border border-slate-800 rounded-lg transition-all"
                    title="إضافة عنوان فرعي"
                  >
                    H2 فرعي
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatSnippet('**', '**', 'نص عريض')}
                    className="px-2.5 py-1 text-xs font-bold bg-slate-950 hover:bg-slate-800 text-white border border-slate-800 rounded-lg transition-all"
                    title="نص عريض"
                  >
                    B عريض
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatSnippet('1. ', '\n2. عنصر ثاني\n3. عنصر ثالث', 'عنصر أول')}
                    className="px-2.5 py-1 text-xs font-bold bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 rounded-lg transition-all"
                    title="قائمة مرقمة"
                  >
                    1. قائمة أرقام
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatSnippet('- ', '\n- عنصر ثاني\n- عنصر ثالث', 'عنصر أول')}
                    className="px-2.5 py-1 text-xs font-bold bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 rounded-lg transition-all"
                    title="قائمة نقطية"
                  >
                    • قائمة نقطية
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatSnippet('> ملاحظة: ', '\n', 'اكتب الملاحظة التعليمية هنا...')}
                    className="px-2.5 py-1 text-xs font-bold bg-slate-950 hover:bg-slate-800 text-amber-400 hover:text-amber-300 border border-slate-800 rounded-lg transition-all flex items-center gap-1"
                    title="مربع ملاحظة مميزة"
                  >
                    <span>💡 ملاحظة هامة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatSnippet('```python\n', '\n```', '# اكتب الكود هنا')}
                    className="px-2.5 py-1 text-xs font-bold bg-slate-950 hover:bg-slate-800 text-emerald-400 hover:text-emerald-300 border border-slate-800 rounded-lg transition-all font-mono"
                    title="كتلة كود برمجي"
                  >
                    {'</>'} كود
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatSnippet('\n---\n', '', '')}
                    className="px-2.5 py-1 text-xs font-bold bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 rounded-lg transition-all"
                    title="خط فاصل بين الفقرات"
                  >
                    — خط فاصل
                  </button>
                </div>

                <textarea
                  ref={contentTextareaRef}
                  rows={12}
                  value={lessonForm.content_rich}
                  onChange={(e) => setLessonForm({ ...lessonForm, content_rich: e.target.value })}
                  className="w-full p-4 bg-slate-950 border border-slate-700 focus:border-indigo-500 rounded-xl text-white text-sm leading-relaxed outline-none transition-all"
                  style={{ whiteSpace: 'pre-wrap' }}
                  placeholder={"# الدرس الأول: مقدمة في البرمجة\n\nالبرمجة هي عملية كتابة تعليمات واضحة ينفذها الكمبيوتر.\n\n## أهم المفاهيم:\n1. الخوارزمية (Algorithm)\n2. البرنامج (Program)\n3. لغات البرمجة\n\n> ملاحظة: الترتيب المنطقي للخطوات هو أساس نجاح أي برنامج!\n\n---\n\nيمكنك استخدام الأزرار بالأعلى للتنسيق السريع، أو كتابة الشرح بحرية مع ترك سطر فارغ بين الفقرات."}
                />
              </div>
            ) : (
              /* Live Preview */
              <div className="p-6 bg-slate-950/80 border border-slate-800 rounded-2xl min-h-[300px] max-h-[450px] overflow-y-auto space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5 text-indigo-400 font-bold">
                    <Eye className="w-4 h-4" />
                    <span>معاينة حية لشكل الشرح كما سيظهر للطلاب:</span>
                  </span>
                  <span className="text-[11px] text-slate-500">منسق تلقائياً</span>
                </div>
                <div
                  className="leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: formatLessonContent(lessonForm.content_rich) }}
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">كود البداية والتطبيق العملي (Starter Code):</label>
            <textarea
              rows={4}
              dir="ltr"
              value={lessonForm.starter_code}
              onChange={(e) => setLessonForm({ ...lessonForm, starter_code: e.target.value })}
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs"
              placeholder="# اكتب كود بداية التمرين أو التطبيق..."
            />
          </div>

          {/* Attachments & Slides (PDF / PPTX / Docs / Sheets) Section with Drag & Drop */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-200 flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-amber-400" />
                <span>مرفقات الدرس والعروض التقديمية (PDF / PPTX / Slides / Word / ZIP):</span>
              </label>

              <label className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-lg cursor-pointer text-[11px] font-bold transition-all flex items-center gap-1.5 shadow-sm">
                <Upload className="w-3.5 h-3.5" />
                <span>رفع ملف من جهازك</span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.pptx,.ppt,.docx,.doc,.xlsx,.xls,.zip,.rar,.7z,.txt,.py,.cpp,.js"
                  onChange={(e) => {
                    if (e.target.files) {
                      for (let i = 0; i < e.target.files.length; i++) {
                        handleUploadAttachmentFile(e.target.files[i]);
                      }
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {/* Drag & Drop Area for PDF / PPTX */}
            <div
              onDragEnter={handleAttachmentDragEnter}
              onDragOver={handleAttachmentDragOver}
              onDragLeave={handleAttachmentDragLeave}
              onDrop={handleAttachmentDrop}
              className={`border-2 border-dashed rounded-2xl p-5 text-center transition-all ${
                isAttachmentDragging
                  ? 'border-amber-400 bg-amber-950/30 shadow-xl scale-[1.01]'
                  : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
              }`}
            >
              {attachmentUploading ? (
                <div className="flex flex-col items-center justify-center space-y-2 py-3">
                  <div className="w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin"></div>
                  <span className="font-bold text-amber-300 text-xs">{attachmentProgress}</span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center space-y-1.5">
                  <div className="flex items-center gap-2 text-slate-400">
                    <FileText className="w-5 h-5 text-rose-400" />
                    <Presentation className="w-5 h-5 text-amber-400" />
                    <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                    <FileArchive className="w-5 h-5 text-purple-400" />
                  </div>
                  <p className="font-bold text-white text-xs">
                    اسحب وأفلت ملفات الـ PDF أو عروض PowerPoint (PPTX) أو المذكرات هنا مباشرة
                  </p>
                  <p className="text-[11px] text-slate-500">
                    يدعم: PDF, PPTX, PPT, DOCX, XLSX, ZIP لتمكين الطلاب من قراءتها وتحميلها داخل الدرس
                  </p>
                </div>
              )}
            </div>

            {/* List of Attached Resources */}
            {lessonForm.resources && lessonForm.resources.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-900">
                <span className="text-[11px] font-bold text-slate-400">
                  الملفات المرفقة بالدرس ({lessonForm.resources.length}):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {lessonForm.resources.map((res, idx) => {
                    const isPdf = res.file_type?.toLowerCase() === 'pdf' || res.file_url.endsWith('.pdf');
                    const isPpt = res.file_type?.toLowerCase().includes('ppt') || res.file_url.includes('.ppt');
                    const isDoc = res.file_type?.toLowerCase().includes('doc') || res.file_url.includes('.doc');

                    return (
                      <div
                        key={res.id || idx}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isPdf ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-mono font-bold shrink-0">
                              PDF
                            </span>
                          ) : isPpt ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-mono font-bold shrink-0">
                              PPTX
                            </span>
                          ) : isDoc ? (
                            <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[10px] font-mono font-bold shrink-0">
                              DOCX
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 text-[10px] font-mono shrink-0">
                              {res.file_type || 'FILE'}
                            </span>
                          )}

                          <input
                            type="text"
                            value={res.title}
                            onChange={(e) => {
                              const updated = [...lessonForm.resources];
                              updated[idx].title = e.target.value;
                              setLessonForm({ ...lessonForm, resources: updated });
                            }}
                            className="bg-transparent text-slate-200 border-b border-transparent focus:border-indigo-400 focus:outline-none text-xs font-semibold truncate"
                            placeholder="اسم الملف..."
                          />
                        </div>

                        <div className="flex items-center gap-2 shrink-0 mr-2">
                          {res.file_size && (
                            <span className="text-[10px] text-slate-500 font-mono">
                              {(res.file_size / (1024 * 1024)).toFixed(1)} MB
                            </span>
                          )}
                          <a
                            href={res.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 text-slate-400 hover:text-indigo-400"
                            title="تحميل / معاينة"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = lessonForm.resources.filter((_, i) => i !== idx);
                              setLessonForm({ ...lessonForm, resources: updated });
                            }}
                            className="p-1 text-slate-500 hover:text-rose-400"
                            title="حذف الملف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setShowLessonModal(false)}
              className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={videoUploading}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-md cursor-pointer disabled:opacity-50"
            >
              حفظ الدرس
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

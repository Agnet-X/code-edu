import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api.ts';
import { usePlatform } from '../context/PlatformContext.tsx';
import {
  FolderArchive,
  Upload,
  File,
  FileText,
  Image,
  Video,
  Code2,
  Trash2,
  Copy,
  Check,
  Download,
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Eye,
  Sparkles,
  Search,
  Filter,
  CheckSquare,
  Square,
  HardDrive
} from 'lucide-react';

export const AdminFilesView: React.FC = () => {
  const [files, setFiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingBulk, setDeletingBulk] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'pdf' | 'images' | 'videos' | 'archives' | 'code'>('all');
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);

  const dragCounterRef = useRef(0);
  const { toast } = usePlatform();

  const loadFiles = async () => {
    setLoading(true);
    const res = await api.getAdminFiles();
    if (res.success && res.data) {
      setFiles(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadFiles();
  }, []);

  const uploadFileList = async (fileList: FileList | File[]) => {
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    let successCount = 0;

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setUploadProgressText(`جاري رفع: ${file.name} (${i + 1}/${fileList.length})...`);

      const formData = new FormData();
      formData.append('file', file);

      const res = await api.uploadFile(formData);
      if (res.success) {
        successCount++;
      } else {
        toast(`فشل رفع ${file.name}: ${res.error || 'خطأ غير معروف'}`, 'error');
      }
    }

    setUploading(false);
    setUploadProgressText('');
    if (successCount > 0) {
      toast(`تم رفع ${successCount} ملف بنجاح وحفظها في التخزين الدائم!`, 'success');
      loadFiles();
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      uploadFileList(e.target.files);
    }
  };

  // Drag and Drop handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounterRef.current = 0;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      uploadFileList(e.dataTransfer.files);
      e.dataTransfer.clearData();
    }
  };

  // Single Delete
  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`هل أنت متأكد من حذف الملف:\n"${name}"؟`)) return;
    const res = await api.deleteFile(id);
    if (res.success) {
      toast('تم حذف الملف بنجاح', 'success');
      setSelectedFileIds(prev => prev.filter(fId => fId !== id));
      loadFiles();
    } else {
      toast(res.error || 'فشل حذف الملف', 'error');
    }
  };

  // Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedFileIds.length === 0) return;
    if (!confirm(`هل أنت متأكد من رغبتك في حذف ${selectedFileIds.length} ملف نهائياً؟`)) return;

    setDeletingBulk(true);
    const res = await api.bulkDeleteFiles(selectedFileIds);
    setDeletingBulk(false);

    if (res.success) {
      toast(`تم حذف ${res.data?.deleted_count || selectedFileIds.length} ملف بنجاح`, 'success');
      setSelectedFileIds([]);
      loadFiles();
    } else {
      toast(res.error || 'فشل حذف بعض أو كل الملفات المحددة', 'error');
    }
  };

  // Selection toggle
  const toggleSelectAll = () => {
    if (selectedFileIds.length === filteredFiles.length) {
      setSelectedFileIds([]);
    } else {
      setSelectedFileIds(filteredFiles.map(f => f.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedFileIds(prev =>
      prev.includes(id) ? prev.filter(fId => fId !== id) : [...prev, id]
    );
  };

  const handleCopyLink = (url: string, id: string) => {
    const fullUrl = window.location.origin + url;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(id);
    toast('تم نسخ الرابط المباشر للملف', 'success');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getFileCategory = (mime: string, name: string): 'pdf' | 'images' | 'videos' | 'archives' | 'code' | 'other' => {
    const lowerName = name.toLowerCase();
    if (mime.includes('pdf') || lowerName.endsWith('.pdf')) return 'pdf';
    if (mime.includes('image') || /\.(png|jpe?g|webp|gif|svg)$/i.test(lowerName)) return 'images';
    if (mime.includes('video') || /\.(mp4|webm|mov|mkv)$/i.test(lowerName)) return 'videos';
    if (mime.includes('zip') || mime.includes('tar') || /\.(zip|rar|7z|tar|gz)$/i.test(lowerName)) return 'archives';
    if (/\.(py|js|ts|tsx|jsx|html|css|cpp|java|json)$/i.test(lowerName)) return 'code';
    return 'other';
  };

  const getFileIcon = (mime: string, name: string) => {
    const cat = getFileCategory(mime, name);
    if (cat === 'pdf') return <FileText className="w-6 h-6 text-rose-400" />;
    if (cat === 'images') return <Image className="w-6 h-6 text-cyan-400" />;
    if (cat === 'videos') return <Video className="w-6 h-6 text-purple-400" />;
    if (cat === 'archives') return <FolderArchive className="w-6 h-6 text-amber-400" />;
    if (cat === 'code') return <Code2 className="w-6 h-6 text-emerald-400" />;
    return <File className="w-6 h-6 text-indigo-400" />;
  };

  // Filter and search
  const filteredFiles = files.filter(f => {
    const matchesSearch =
      (f.original_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (f.filename || '').toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (selectedCategory === 'all') return true;
    const cat = getFileCategory(f.mime_type || '', f.original_name || '');
    return cat === selectedCategory;
  });

  const totalBytes = files.reduce((acc, f) => acc + (f.size || 0), 0);
  const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-3">
            <FolderArchive className="w-7 h-7 text-indigo-400" />
            <span>مدير الملفات والمرفقات السحابية</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            تحكم كامل وسهل في الملفات: رفع، تنزيل، نسخ الروابط، وحذف الملفات الفردية أو الجماعية.
          </p>
        </div>

        {/* Upload Button */}
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer self-start sm:self-auto">
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'جاري الرفع...' : 'رفع ملفات جديدة'}</span>
            <input
              type="file"
              multiple
              onChange={handleFileInputChange}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Instant Sync Notice Banner */}
      <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-indigo-950/60 border border-indigo-500/30 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-indigo-200">
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-indigo-400 shrink-0" />
          <div className="leading-relaxed">
            <strong>مكتبة حرة ومباشرة:</strong> يمكنك رفع الكتب، المذكرات، والصور وحذف أي ملف في أي وقت بنقرة واحدة ليتم حذفه من Firebase فوراً.
          </div>
        </div>
        <div className="flex items-center gap-2 text-slate-400 shrink-0 bg-slate-950/60 px-3 py-1.5 rounded-xl border border-slate-800">
          <HardDrive className="w-4 h-4 text-indigo-400" />
          <span>المساحة: <strong>{totalMB} MB</strong> ({files.length} ملف)</span>
        </div>
      </div>

      {/* Drag & Drop Dropzone */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-3xl p-6 sm:p-8 text-center transition-all ${
          isDragging
            ? 'border-indigo-400 bg-indigo-950/40 scale-[1.01] shadow-2xl shadow-indigo-500/20'
            : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
        }`}
      >
        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-lg">
            <UploadCloud className={`w-6 h-6 ${uploading ? 'animate-bounce' : ''}`} />
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-0.5">
              اسحب وأفلت أي ملفات أو كتب هنا
            </h3>
            <p className="text-[11px] text-slate-400">
              يدعم ملفات PDF، صور PNG/JPG/WebP، أكواد، ومستندات مضغوطة.
            </p>
          </div>

          {uploading && (
            <div className="p-2.5 rounded-xl bg-indigo-950/80 border border-indigo-500/50 text-xs text-indigo-300 font-bold flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
              <span>{uploadProgressText || 'جاري رفع ومعالجة الملفات...'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Controls: Search, Category Filters, and Bulk Actions */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم عن أي كتاب أو ملف أو مذكرة..."
              className="w-full pr-10 pl-3 py-2 bg-slate-950 border border-slate-750 rounded-xl text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Bulk Actions Button (visible when items selected) */}
          {selectedFileIds.length > 0 && (
            <div className="flex items-center gap-2 shrink-0 animate-fadeIn">
              <span className="text-xs font-bold text-indigo-300 bg-indigo-950/80 border border-indigo-800/80 px-3 py-1.5 rounded-xl">
                تم تحديد: {selectedFileIds.length}
              </span>
              <button
                onClick={handleBulkDelete}
                disabled={deletingBulk}
                className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-rose-600/30 transition-all cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{deletingBulk ? 'جاري الحذف...' : `حذف الملفات المحددة (${selectedFileIds.length})`}</span>
              </button>
              <button
                onClick={() => setSelectedFileIds([])}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl"
              >
                إلغاء التحديد
              </button>
            </div>
          )}
        </div>

        {/* Categories Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 text-xs">
          <span className="text-slate-400 font-bold ml-2 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-indigo-400" />
            <span>التصنيف:</span>
          </span>
          {[
            { id: 'all', label: 'كافة الملفات' },
            { id: 'pdf', label: 'كتب ومستندات PDF' },
            { id: 'images', label: 'صور ورسومات' },
            { id: 'videos', label: 'فيديوهات' },
            { id: 'code', label: 'أكواد برمجية' },
            { id: 'archives', label: 'ملفات مضغوطة' }
          ].map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id as any)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all text-xs cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Files List Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSelectAll}
              className="flex items-center gap-1.5 text-slate-300 hover:text-white font-bold cursor-pointer"
            >
              {selectedFileIds.length > 0 && selectedFileIds.length === filteredFiles.length ? (
                <CheckSquare className="w-4 h-4 text-indigo-400" />
              ) : (
                <Square className="w-4 h-4 text-slate-500" />
              )}
              <span>تحديد الكل ({filteredFiles.length})</span>
            </button>
          </div>
          <span className="text-slate-400">
            المعروض: <strong>{filteredFiles.length}</strong> من إجمالي <strong>{files.length}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-bold uppercase">
              <tr>
                <th className="py-3.5 px-4 w-12 text-center">اختيار</th>
                <th className="py-3.5 px-4">اسم الملف والمستند</th>
                <th className="py-3.5 px-4 text-center">النوع</th>
                <th className="py-3.5 px-4 text-center">الحجم</th>
                <th className="py-3.5 px-4 text-center">تاريخ الرفع</th>
                <th className="py-3.5 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    جاري تحميل قائمة الملفات...
                  </td>
                </tr>
              ) : filteredFiles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <FolderArchive className="w-8 h-8 text-slate-600" />
                      <span>لا توجد ملفات تطابق البحث أو التصنيف المحدد.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredFiles.map((file) => {
                  const isSelected = selectedFileIds.includes(file.id);
                  return (
                    <tr
                      key={file.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-indigo-950/30' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => toggleSelectOne(file.id)}
                          className="cursor-pointer text-slate-400 hover:text-indigo-400"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-indigo-400" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-600" />
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 shrink-0">
                            {getFileIcon(file.mime_type || '', file.original_name || '')}
                          </div>
                          <div>
                            <div className="font-bold text-slate-200 text-sm line-clamp-1">{file.original_name}</div>
                            <div className="text-[10px] text-slate-500 font-mono">{file.filename}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-400 font-mono text-[11px]">
                        {file.mime_type?.split('/')[1]?.toUpperCase() || 'FILE'}
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-300 font-mono font-semibold">
                        {Math.round((file.size || 0) / 1024)} KB
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-400 font-mono">
                        {file.created_at?.slice(0, 10)}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleCopyLink(file.url, file.id)}
                            title="نسخ الرابط المباشر لاستخدامه في الدروس"
                            className="p-2 text-slate-400 hover:text-indigo-400 rounded-xl bg-slate-950 border border-slate-850 hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            {copiedId === file.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                          </button>

                          <a
                            href={file.url}
                            target="_blank"
                            rel="noreferrer"
                            title="معاينة وقراءة الملف في نافذة جديدة"
                            className="p-2 text-slate-400 hover:text-cyan-400 rounded-xl bg-slate-950 border border-slate-850 hover:bg-slate-800 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </a>

                          <a
                            href={file.url}
                            download
                            title="تنزيل الملف"
                            className="p-2 text-slate-400 hover:text-emerald-400 rounded-xl bg-slate-950 border border-slate-850 hover:bg-slate-800 transition-colors"
                          >
                            <Download className="w-4 h-4" />
                          </a>

                          <button
                            onClick={() => handleDelete(file.id, file.original_name)}
                            title="حذف هذا الملف نهائياً"
                            className="p-2 text-slate-400 hover:text-rose-400 rounded-xl bg-slate-950 border border-slate-850 hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

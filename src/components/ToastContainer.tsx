import React from 'react';
import { usePlatform } from '../context/PlatformContext.tsx';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toastMessage } = usePlatform();

  if (!toastMessage) return null;

  const { message, type } = toastMessage;

  const bgStyles = {
    success: 'bg-emerald-950 border-emerald-500/50 text-emerald-200 shadow-emerald-950/50',
    error: 'bg-rose-950 border-rose-500/50 text-rose-200 shadow-rose-950/50',
    info: 'bg-indigo-950 border-indigo-500/50 text-indigo-200 shadow-indigo-950/50'
  }[type];

  const Icon = {
    success: CheckCircle2,
    error: AlertCircle,
    info: Info
  }[type];

  return (
    <div className="fixed bottom-6 left-6 z-50 max-w-md animate-in fade-in slide-in-from-bottom-5 duration-300">
      <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md ${bgStyles}`}>
        <Icon className="w-5 h-5 shrink-0" />
        <p className="text-sm font-medium leading-relaxed">{message}</p>
      </div>
    </div>
  );
};

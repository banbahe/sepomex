'use client';

export type ToastKind = 'success' | 'error' | 'info';
export interface ToastData {
  kind: ToastKind;
  msg: string;
}

const STYLES: Record<ToastKind, string> = {
  success: 'border-emerald-800 bg-emerald-950/90 text-emerald-200',
  error: 'border-red-800 bg-red-950/90 text-red-200',
  info: 'border-blue-800 bg-blue-950/90 text-blue-200',
};
const ICONS: Record<ToastKind, string> = {
  success: '✓',
  error: '✕',
  info: 'ℹ',
};

export function Toast({ toast }: { toast: ToastData | null }) {
  if (!toast) return null;
  return (
    <div className="fixed bottom-5 right-5 z-[100]">
      <div
        className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 shadow-lg backdrop-blur ${STYLES[toast.kind]}`}
      >
        <span className="font-bold">{ICONS[toast.kind]}</span>
        <span className="text-sm">{toast.msg}</span>
      </div>
    </div>
  );
}
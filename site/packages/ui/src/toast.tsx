import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

import { SquircleBorder, useComposedRef, useSquircleBorder, useSquircleClip } from './squircle';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

interface ToastContextType {
  toasts: Toast[];
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

// Global toast helper for non-React contexts
export const toast = {
  success: (title: string, message?: string) => {
    const event = new CustomEvent('toast', { detail: { type: 'success', title, message } });
    window.dispatchEvent(event);
  },
  error: (title: string, message?: string) => {
    const event = new CustomEvent('toast', { detail: { type: 'error', title, message } });
    window.dispatchEvent(event);
  },
  info: (title: string, message?: string) => {
    const event = new CustomEvent('toast', { detail: { type: 'info', title, message } });
    window.dispatchEvent(event);
  },
  warning: (title: string, message?: string) => {
    const event = new CustomEvent('toast', { detail: { type: 'warning', title, message } });
    window.dispatchEvent(event);
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((type: Toast['type'], title: string, message?: string) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Listen for global toast events
  React.useEffect(() => {
    const handler = (e: Event) => {
      const { type, title, message } = (e as CustomEvent).detail;
      addToast(type, title, message);
    };
    window.addEventListener('toast', handler);
    return () => window.removeEventListener('toast', handler);
  }, [addToast]);

  // Stable functions: components put `toast.error` in effect dependencies; a new function each render made a failing
  // load toast, re-render, and load again without end.
  const actions = useMemo(
    () => ({ success: (t: string, m?: string) => addToast('success', t, m), error: (t: string, m?: string) => addToast('error', t, m), info: (t: string, m?: string) => addToast('info', t, m), warning: (t: string, m?: string) => addToast('warning', t, m), dismiss }),
    [addToast, dismiss],
  );
  const value = useMemo(() => ({ toasts, ...actions }), [toasts, actions]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" aria-atomic="false" className="fixed bottom-20 right-3 z-[10002] flex flex-col gap-2 md:bottom-5 md:right-5">
        {toasts.map(toast => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const clip = useSquircleClip<HTMLDivElement>(20);
  const border = useSquircleBorder<HTMLDivElement>(20);
  const ref = useComposedRef(clip.ref, border.ref);
  const bad = toast.type === 'error' || toast.type === 'warning';

  return (
    <div ref={ref} style={clip.style} className="relative flex w-[22rem] max-w-[calc(100vw-1.5rem)] items-start gap-3 bg-white p-3.5 pr-3 font-sans text-ink shadow-[0_12px_30px_rgba(13,42,76,0.12)] animate-in slide-in-from-right">
      <img src="/logo.svg" alt="" className={`size-8 shrink-0 rounded-[10px] ${bad ? 'opacity-90 saturate-0' : ''}`} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold leading-5">log<span className="ml-1.5 text-[13px] font-medium text-[#8796A8]">now</span></p>
        <p className="mt-0.5 text-[15px] font-medium leading-5 text-[#4A5B70]">{toast.title}</p>
        {toast.message && <p className="mt-0.5 text-sm font-medium text-[#8796A8]">{toast.message}</p>}
      </div>
      <button type="button" aria-label="Dismiss" onClick={() => onDismiss(toast.id)} className="shrink-0 p-1 text-[#8796A8] hover:text-ink">
        <svg className="size-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      <SquircleBorder border={border.state} stroke={bad ? '#F7C9C9' : '#CFE3FB'} strokeWidth={3} transitionStroke={false} />
    </div>
  );
}

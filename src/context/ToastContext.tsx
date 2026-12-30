import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
}

interface ToastApi {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TOAST_STYLES: Record<ToastKind, string> = {
  success: 'border-emerald-500/25 bg-[#0d1913]',
  error: 'border-red-500/30 bg-[#1a0e0e]',
  info: 'border-gold/25 bg-[#171307]',
};

const TOAST_ICONS: Record<ToastKind, ReactNode> = {
  success: <CheckCircle2 className="h-5 w-5 text-emerald-400" />,
  error: <XCircle className="h-5 w-5 text-red-400" />,
  info: <Info className="h-5 w-5 text-gold" />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const add = useCallback(
    (kind: ToastKind, title: string, description?: string) => {
      const id = crypto.randomUUID();
      setItems((current) => [...current.slice(-3), { id, kind, title, description }]);
      window.setTimeout(() => remove(id), kind === 'error' ? 8000 : 5000);
    },
    [remove],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, description) => add('success', title, description),
      error: (title, description) => add('error', title, description),
      info: (title, description) => add('info', title, description),
    }),
    [add],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[120] flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:right-0 sm:items-end sm:p-6"
        aria-live="polite"
        aria-atomic="false"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.kind === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border p-4 shadow-2xl backdrop-blur-xl animate-fade-up',
              TOAST_STYLES[item.kind],
            )}
          >
            <div className="mt-0.5 shrink-0">{TOAST_ICONS[item.kind]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">{item.title}</p>
              {item.description ? (
                <p className="mt-1 text-xs leading-relaxed text-neutral-400">{item.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => remove(item.id)}
              className="shrink-0 rounded-lg p-1 text-neutral-500 transition hover:bg-white/5 hover:text-white"
              aria-label="Закрыть уведомление"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

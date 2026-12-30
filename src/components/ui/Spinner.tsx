import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Spinner({ className, label = 'Загрузка' }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn('inline-flex items-center justify-center gap-2', className)}>
      <Loader2 className="h-5 w-5 animate-spin text-gold" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Загрузка' }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <Spinner />
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-neutral-500">{label}</p>
    </div>
  );
}

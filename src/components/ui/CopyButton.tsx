import { useEffect, useState, type MouseEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn, copyText } from '@/lib/utils';

interface CopyButtonProps {
  value: string;
  label?: string;
  successLabel?: string;
  className?: string;
  iconOnly?: boolean;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}

export function CopyButton({
  value,
  label = 'Копировать',
  successLabel = 'Скопировано',
  className,
  iconOnly = false,
  onClick,
}: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = window.setTimeout(() => setState('idle'), 2200);
    return () => window.clearTimeout(timer);
  }, [state]);

  const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onClick?.(event);
    try {
      await copyText(value);
      setState('copied');
    } catch {
      setState('error');
    }
  };

  const text = state === 'copied' ? successLabel : state === 'error' ? 'Ошибка' : label;

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg text-xs font-bold transition',
        iconOnly ? 'h-9 w-9' : 'h-9 px-3',
        state === 'copied'
          ? 'bg-emerald-500/10 text-emerald-300'
          : state === 'error'
            ? 'bg-red-500/10 text-red-300'
            : 'bg-white/[0.05] text-neutral-400 hover:bg-white/10 hover:text-white',
        className,
      )}
      aria-label={text}
      title={text}
    >
      {state === 'copied' ? (
        <Check className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Copy className="h-4 w-4" aria-hidden="true" />
      )}
      {!iconOnly ? <span aria-live="polite">{text}</span> : <span className="sr-only" aria-live="polite">{text}</span>}
    </button>
  );
}

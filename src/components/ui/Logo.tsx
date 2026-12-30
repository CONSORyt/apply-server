import { useId } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

function GoldMark({ className }: { className?: string }) {
  const gradientId = `gc-gold-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 48 52"
      className={cn('h-9 w-auto shrink-0', className)}
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="4" x2="40" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF3B0" />
          <stop offset="0.48" stopColor="#FFC928" />
          <stop offset="1" stopColor="#B87F00" />
        </linearGradient>
      </defs>
      <path
        d="M24 2.8 44.2 14.4v23.2L24 49.2 3.8 37.6V14.4L24 2.8Z"
        fill="#0B0B0B"
        stroke={`url(#${gradientId})`}
        strokeWidth="2"
      />
      <path
        d="M24 9.9 38.4 18v14.8L24 41 9.6 32.8V18L24 9.9Z"
        fill={`url(#${gradientId})`}
        fillOpacity="0.1"
        stroke={`url(#${gradientId})`}
        strokeOpacity="0.45"
      />
      <path
        d="M32.1 19.5a10.7 10.7 0 1 0 2 8.4h-10v-4.6h14.6c.2 1 .3 2 .3 3.2 0 7.9-6 14.1-14.9 14.1S9.3 34.5 9.3 26.7 15.3 12.6 24.1 12.6c4.3 0 8.1 1.7 10.8 4.6l-3.1 3.2a8.4 8.4 0 0 0-6.8-3.3c-5.8 0-10 4.2-10 9.9s4.2 9.9 10 9.9c4.4 0 8.1-2.4 9.8-6.2h-7.4v-4.6h12.1v-2.6l-7.4-4Z"
        fill={`url(#${gradientId})`}
      />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  compact?: boolean;
  asLink?: boolean;
}

export function Logo({ className, compact = false, asLink = true }: LogoProps) {
  const content = (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <GoldMark />
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[13px] font-extrabold tracking-[0.12em] text-white sm:text-sm">
            GOLDEN CRAFT
          </span>
          <span className="mt-1 text-[8px] font-extrabold uppercase tracking-[0.34em] text-gold/80 sm:text-[9px]">
            Season III
          </span>
        </span>
      ) : null}
    </span>
  );

  if (!asLink) return content;

  return (
    <Link
      to="/"
      aria-label="Golden Craft Season 3 — на главную"
      className="inline-flex rounded-lg transition hover:opacity-90"
    >
      {content}
    </Link>
  );
}

export { GoldMark };

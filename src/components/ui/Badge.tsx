import { CheckCircle2, Clock3, MailCheck, MailWarning, ShieldCheck, XCircle } from 'lucide-react';
import { ADMIN_ROLE_LABELS, type AdminRole } from '@shared/admin';
import { STATUS_LABELS, type ApplicationStatus } from '@shared/application';
import type { MailState } from '@/types';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  pending: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  accepted: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
  rejected: 'border-red-400/25 bg-red-400/10 text-red-300',
};

const STATUS_ICONS: Record<ApplicationStatus, typeof Clock3> = {
  pending: Clock3,
  accepted: CheckCircle2,
  rejected: XCircle,
};

export function StatusBadge({
  status,
  className,
}: {
  status: ApplicationStatus;
  className?: string;
}) {
  const Icon = STATUS_ICONS[status];
  return (
    <span className={cn('badge', STATUS_STYLES[status], className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function RoleBadge({ role, className }: { role: AdminRole; className?: string }) {
  return (
    <span className={cn('badge', 'border-gold/30 bg-gold/10 text-gold', className)}>
      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
      {ADMIN_ROLE_LABELS[role]}
    </span>
  );
}

const MAIL_STYLES: Record<MailState, string> = {
  sending: 'border-sky-400/25 bg-sky-400/10 text-sky-300',
  sent: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
  failed: 'border-red-400/25 bg-red-400/10 text-red-300',
};

const MAIL_LABELS: Record<MailState, string> = {
  sending: 'Отправляется',
  sent: 'Отправлено',
  failed: 'Ошибка',
};

export function MailStateBadge({ state, className }: { state: MailState; className?: string }) {
  const Icon = state === 'sent' ? MailCheck : state === 'failed' ? MailWarning : Clock3;
  return (
    <span className={cn('badge', MAIL_STYLES[state], className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {MAIL_LABELS[state]}
    </span>
  );
}

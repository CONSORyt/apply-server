import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Inbox,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type { ApplicationStatus } from '@shared/application';
import { STATUS_LABELS } from '@shared/application';
import type { ApplicationRecord } from '@/types';
import { useApplications } from '@/hooks/useApplications';
import { usePageMeta } from '@/lib/seo';
import { useToast } from '@/context/ToastContext';
import { refreshPublicStats } from '@/lib/api';
import { normalizeError } from '@/lib/errors';
import { cn, formatDateTime, pluralizeRu, relativeTime, toDate } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { ErrorState, EmptyState } from '@/components/ui/EmptyState';
import { ApplicationDrawer } from '@/components/admin/ApplicationDrawer';

type StatusFilter = 'all' | ApplicationStatus;
type SortMode = 'newest' | 'oldest' | 'nick';

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'pending', label: STATUS_LABELS.pending },
  { value: 'accepted', label: STATUS_LABELS.accepted },
  { value: 'rejected', label: STATUS_LABELS.rejected },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function isRecent(application: ApplicationRecord): boolean {
  const date = toDate(application.createdAt);
  return Boolean(date && Date.now() - date.getTime() < DAY_MS);
}

function matchesSearch(application: ApplicationRecord, needle: string): boolean {
  if (!needle) return true;
  const haystack = [
    application.applicationNumber,
    application.minecraftNick,
    application.email,
    application.discord,
    application.channelUrl,
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
}

function SortButton({
  mode,
  current,
  onChange,
  children,
}: {
  mode: SortMode;
  current: SortMode;
  onChange: (mode: SortMode) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(mode)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold transition',
        current === mode
          ? 'bg-gold/10 text-gold ring-1 ring-inset ring-gold/25'
          : 'text-neutral-500 hover:bg-white/[0.04] hover:text-white',
      )}
    >
      {children}
    </button>
  );
}

export function AdminDashboardPage() {
  const { applications, loading, error, reload, refresh } = useApplications();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortMode>('newest');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshingStats, setRefreshingStats] = useState(false);

  usePageMeta({
    title: 'Заявки — админ-панель Golden Craft',
    description: 'Панель управления заявками Golden Craft Season 3.',
    path: '/admin',
    noindex: true,
  });

  const counts = useMemo(() => {
    const base = { all: applications.length, pending: 0, accepted: 0, rejected: 0, new24h: 0 };
    for (const application of applications) {
      base[application.status] += 1;
      if (isRecent(application)) base.new24h += 1;
    }
    return base;
  }, [applications]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const items = applications.filter(
      (application) =>
        (status === 'all' || application.status === status) &&
        matchesSearch(application, needle),
    );

    return items.sort((a, b) => {
      if (sort === 'nick') {
        return a.minecraftNick.localeCompare(b.minecraftNick, 'ru');
      }
      const aTime = toDate(a.createdAt)?.getTime() ?? 0;
      const bTime = toDate(b.createdAt)?.getTime() ?? 0;
      return sort === 'oldest' ? aTime - bTime : bTime - aTime;
    });
  }, [applications, search, status, sort]);

  const selected = selectedId ? applications.find((item) => item.id === selectedId) ?? null : null;
  const hasFilters = search.trim().length > 0 || status !== 'all';

  async function handleRefreshStats() {
    setRefreshingStats(true);
    try {
      await refreshPublicStats();
      toast.success('Публичная статистика пересчитана');
    } catch (refreshError) {
      toast.error('Не удалось пересчитать статистику', normalizeError(refreshError).message);
    } finally {
      setRefreshingStats(false);
    }
  }

  const statCards = [
    {
      label: 'Всего заявок',
      value: counts.all,
      hint: 'за всё время',
      icon: Inbox,
      className: 'text-neutral-300',
      iconClassName: 'border-white/10 bg-white/[0.04] text-neutral-400',
    },
    {
      label: 'На рассмотрении',
      value: counts.pending,
      hint: `+${counts.new24h} за 24 часа`,
      icon: Clock3,
      className: 'text-amber-300',
      iconClassName: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
    },
    {
      label: 'Принято',
      value: counts.accepted,
      hint: 'из 30 мест',
      icon: CheckCircle2,
      className: 'text-emerald-300',
      iconClassName: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
    },
    {
      label: 'Отклонено',
      value: counts.rejected,
      hint: 'история отказов',
      icon: XCircle,
      className: 'text-red-300',
      iconClassName: 'border-red-400/20 bg-red-400/10 text-red-300',
    },
  ];

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">
            <ShieldCheck className="h-3.5 w-3.5" />
            Управление набором
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-white sm:text-4xl">
            Заявки
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="relative flex h-1.5 w-1.5">
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              Загружено с защищённого сервера
            </span>
            <span className="text-neutral-700">·</span>
            <span>
              {counts.all} {pluralizeRu(counts.all, ['заявка', 'заявки', 'заявок'])} в базе
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefreshStats}
            loading={refreshingStats}
            leftIcon={!refreshingStats ? <RefreshCw className="h-3.5 w-3.5" /> : undefined}
          >
            Статистика сайта
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={reload}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Обновить
          </Button>
        </div>
      </div>

      <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-white/[0.08] bg-[#0b0b0b] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neutral-500">
                    {card.label}
                  </p>
                  <p className={cn('mt-2 font-display text-3xl font-black leading-none', card.className)}>
                    {loading ? '—' : card.value}
                  </p>
                  <p className="mt-1.5 text-[10px] text-neutral-600">{card.hint}</p>
                </div>
                <div
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                    card.iconClassName,
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0b0b]">
        <div className="border-b border-white/[0.07] p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="relative w-full xl:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-600" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Поиск по нику, номеру, email, Discord…"
                className="input h-10 py-0 pl-10 pr-9 text-[13px]"
                aria-label="Поиск заявок"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-600 transition hover:text-white"
                  aria-label="Очистить поиск"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 hidden items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-neutral-600 sm:inline-flex">
                <SlidersHorizontal className="h-3 w-3" />
                Статус
              </span>
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatus(tab.value)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold transition',
                    status === tab.value
                      ? 'bg-gold/10 text-gold ring-1 ring-inset ring-gold/25'
                      : 'text-neutral-500 hover:bg-white/[0.04] hover:text-white',
                  )}
                >
                  {tab.label}
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 font-mono text-[9px]',
                      status === tab.value
                        ? 'bg-gold/15 text-gold'
                        : 'bg-white/[0.05] text-neutral-600',
                    )}
                  >
                    {counts[tab.value]}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="mr-1 hidden items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-neutral-600 sm:inline-flex">
                <ArrowUpDown className="h-3 w-3" />
              </span>
              <SortButton mode="newest" current={sort} onChange={setSort}>
                Новые
              </SortButton>
              <SortButton mode="oldest" current={sort} onChange={setSort}>
                Старые
              </SortButton>
              <SortButton mode="nick" current={sort} onChange={setSort}>
                Ник
              </SortButton>
            </div>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : filtered.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title="Ничего не найдено"
              description="Измените поисковый запрос или сбросьте фильтр статуса."
              icon={<Search className="h-6 w-6" />}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setStatus('all');
                  }}
                >
                  Сбросить фильтры
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="Заявок пока нет"
              description="Как только игроки начнут отправлять заявки, они появятся здесь автоматически."
              icon={<Users className="h-6 w-6" />}
            />
          )
        ) : (
          <>
            <div className="hidden grid-cols-[92px_minmax(0,1fr)_64px_150px_190px_24px] items-center gap-4 border-b border-white/[0.06] px-4 py-3 text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600 lg:grid">
              <span>Номер</span>
              <span>Игрок</span>
              <span>Возраст</span>
              <span>Статус</span>
              <span>Подана</span>
              <span />
            </div>

            <div className="divide-y divide-white/[0.05]">
              {filtered.map((application) => (
                <button
                  key={application.id}
                  type="button"
                  onClick={() => setSelectedId(application.id)}
                  className="group hidden w-full grid-cols-[92px_minmax(0,1fr)_64px_150px_190px_24px] items-center gap-4 px-4 py-3.5 text-left transition hover:bg-white/[0.025] focus-visible:bg-white/[0.025] lg:grid"
                >
                  <span className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-neutral-500">
                    {isRecent(application) && application.status === 'pending' ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-gold" title="Новая заявка" />
                    ) : null}
                    {application.applicationNumber}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-mono text-[13px] font-bold text-white">
                        {application.minecraftNick}
                      </span>
                      <span className="shrink-0 truncate text-[10px] text-neutral-600">
                        {application.email}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-neutral-600">
                      {application.discord} · {application.timezone || '—'}
                    </span>
                  </span>
                  <span className="text-[13px] text-neutral-400">{application.age || '—'}</span>
                  <span>
                    <StatusBadge status={application.status} />
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    <span className="block">{formatDateTime(application.createdAt)}</span>
                    <span className="mt-0.5 block text-[10px] text-neutral-600">
                      {relativeTime(application.createdAt)}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-neutral-700 transition group-hover:translate-x-0.5 group-hover:text-gold" />
                </button>
              ))}

              {filtered.map((application) => (
                <button
                  key={`mobile-${application.id}`}
                  type="button"
                  onClick={() => setSelectedId(application.id)}
                  className="flex w-full items-start justify-between gap-3 px-4 py-4 text-left transition hover:bg-white/[0.025] lg:hidden"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-neutral-600">
                        {application.applicationNumber}
                      </span>
                      <StatusBadge status={application.status} />
                      {isRecent(application) && application.status === 'pending' ? (
                        <span className="rounded-full bg-gold/15 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-gold">
                          new
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 truncate font-mono text-sm font-bold text-white">
                      {application.minecraftNick}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                      {application.age} лет · {application.timezone || '—'}
                    </p>
                    <p className="mt-1 text-[10px] text-neutral-600">
                      {formatDateTime(application.createdAt)}
                    </p>
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-neutral-700" />
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-3 text-[10px] text-neutral-600">
              <span>
                Показано {filtered.length} из {applications.length}
              </span>
              <span className="hidden sm:inline">Нажмите на строку, чтобы открыть заявку</span>
            </div>
          </>
        )}
      </div>

      <ApplicationDrawer
        key={selectedId ?? 'closed'}
        application={selected}
        onClose={() => setSelectedId(null)}
        onUpdated={refresh}
      />
    </div>
  );
}

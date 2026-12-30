import { ArrowRight, CheckCircle2, Clock3, MailCheck, ShieldCheck, Users } from 'lucide-react';
import type { PublicStats } from '@/types';
import { ButtonLink } from '@/components/ui/Button';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { cn, formatNumber } from '@/lib/utils';

const STEPS = [
  {
    number: '01',
    title: 'Заполните заявку',
    text: 'Расскажите о себе, опыте и контенте. Все поля обязательны — форма проверяет данные до отправки.',
    icon: Users,
  },
  {
    number: '02',
    title: 'Дождитесь решения',
    text: 'Администрация вручную рассматривает заявки. Статус меняется после проверки, без автоматических отказов.',
    icon: Clock3,
  },
  {
    number: '03',
    title: 'Получите письмо',
    text: 'Решение придёт на указанный email. В письме об одобрении будут приватные ссылки на Discord и Telegram.',
    icon: MailCheck,
  },
];

interface SelectionSectionProps {
  stats: PublicStats;
  loading: boolean;
}

export function SelectionSection({ stats, loading }: SelectionSectionProps) {
  const progress = Math.min(100, Math.round((stats.acceptedCount / stats.totalSeats) * 100));
  const full = !stats.applicationsOpen || stats.availableSeats <= 0;

  return (
    <section id="selection" className="relative scroll-mt-28 overflow-hidden py-20 sm:py-28">
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[620px] w-[960px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,201,40,0.07),transparent_65%)] blur-2xl"
        aria-hidden="true"
      />
      <div className="container-shell relative">
        <Reveal>
          <SectionHeading
            eyebrow="Отбор игроков"
            title={
              <>
                30 мест. <span className="text-gold-gradient">Один сезон.</span>
              </>
            }
            description="Мы набираем ограниченный состав, чтобы сохранить плотное и живое сообщество. Каждая заявка рассматривается вручную."
            align="center"
          />
        </Reveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal className="h-full">
            <div className="relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b0b0b] p-6 sm:p-8">
              <div
                className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-gold/10 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-neutral-500">
                    Свободно мест
                  </p>
                  <div className="mt-2 flex items-end gap-2">
                    <span className="font-display text-6xl font-black leading-none tracking-[-0.06em] text-gold-gradient sm:text-7xl">
                      {loading ? '—' : stats.availableSeats}
                    </span>
                    <span className="pb-1.5 text-sm font-bold text-neutral-500">
                      из {stats.totalSeats}
                    </span>
                  </div>
                </div>
                <div
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.14em]',
                    full
                      ? 'border-red-500/25 bg-red-500/10 text-red-300'
                      : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      full ? 'bg-red-400' : 'bg-emerald-400',
                    )}
                  />
                  {full ? 'Набор закрыт' : 'Набор открыт'}
                </div>
              </div>

              <div className="relative mt-8">
                <div className="flex items-center justify-between text-[10px] font-bold text-neutral-500">
                  <span>Принято игроков</span>
                  <span className="font-mono text-neutral-300">
                    {loading ? '—' : `${stats.acceptedCount} / ${stats.totalSeats}`}
                  </span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gold-gradient transition-all duration-700"
                    style={{ width: `${Math.max(1.5, progress)}%` }}
                  />
                </div>
              </div>

              <div className="relative mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">
                    Всего заявок
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-neutral-200">
                    {stats.totalApplications > 0 ? formatNumber(stats.totalApplications) : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">
                    Формат отбора
                  </p>
                  <p className="mt-1 text-sm font-bold text-neutral-200">Ручной</p>
                </div>
              </div>

              <div className="relative mt-auto pt-8">
                {full ? (
                  <span className="btn btn-secondary btn-lg w-full cursor-not-allowed opacity-50">
                    Приём заявок закрыт
                  </span>
                ) : (
                  <ButtonLink
                    to="/apply"
                    size="lg"
                    className="w-full"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Подать заявку
                  </ButtonLink>
                )}
                <p className="mt-3 text-center text-[10px] leading-relaxed text-neutral-600">
                  Заявка не требует регистрации аккаунта на сайте.
                </p>
              </div>
            </div>
          </Reveal>

          <div className="grid gap-4">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <Reveal key={step.number} delay={index * 70}>
                  <div className="group flex gap-4 rounded-2xl border border-white/[0.08] bg-[#0c0c0c]/70 p-5 transition hover:border-gold/25 sm:gap-5 sm:p-6">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold/20 bg-gold/[0.08] text-gold">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] font-medium text-gold/70">
                          {step.number}
                        </span>
                        <h3 className="text-sm font-bold text-white">{step.title}</h3>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-neutral-500">{step.text}</p>
                    </div>
                  </div>
                </Reveal>
              );
            })}

            <Reveal delay={220}>
              <div className="flex items-start gap-3 rounded-2xl border border-gold/15 bg-gold/[0.04] p-5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div className="text-[11px] leading-relaxed text-neutral-400">
                  <p className="font-bold text-neutral-200">Честный отбор</p>
                  <p className="mt-1">
                    Одна активная заявка на Minecraft-ник. Повторная подача после отказа
                    открывается после окончания кулдауна. Все проверки выполняются на сервере.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>

        <Reveal className="mt-5">
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <p className="text-xs leading-relaxed text-neutral-400">
                Решение приходит на email, указанный в заявке. Проверяйте папку «Спам» и
                внимательность при вводе адреса.
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-600">
              Without registration
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

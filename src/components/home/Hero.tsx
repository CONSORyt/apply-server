import { ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import {
  MINECRAFT_VERSION,
  SERVER_CORE,
  SERVER_IP,
} from '@shared/constants';
import type { PublicStats } from '@/types';
import { ButtonLink } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { cn } from '@/lib/utils';

function Cube() {
  return (
    <div className="cube-scene" aria-hidden="true">
      <div className="cube">
        <div className="cube-face cube-face-front">
          <span className="text-gold-gradient">G</span>
        </div>
        <div className="cube-face cube-face-back">
          <span className="text-gold/60">III</span>
        </div>
        <div className="cube-face cube-face-right">
          <span className="text-2xl tracking-[0.2em] text-gold/50">SMP</span>
        </div>
        <div className="cube-face cube-face-left">
          <span className="text-gold/40">03</span>
        </div>
        <div className="cube-face cube-face-top">
          <span className="text-gold/50">✦</span>
        </div>
        <div className="cube-face cube-face-bottom">
          <span className="text-gold/40">GC</span>
        </div>
      </div>
    </div>
  );
}

interface HeroProps {
  stats: PublicStats;
  loading: boolean;
}

export function Hero({ stats, loading }: HeroProps) {
  const progress = Math.min(100, Math.round((stats.acceptedCount / stats.totalSeats) * 100));

  return (
    <section className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute -top-56 left-1/2 h-[760px] w-[1100px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,201,40,0.14),transparent_62%)] blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent"
        aria-hidden="true"
      />

      <div className="container-shell relative grid items-center gap-14 pb-16 pt-14 sm:pt-20 lg:grid-cols-[1.06fr_0.94fr] lg:gap-10 lg:pb-24 lg:pt-24">
        <div className="relative z-10">
          <div className="inline-flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold/[0.07] px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
              </span>
              Season III
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Набор открыт
            </span>
          </div>

          <h1 className="mt-7 font-display text-[clamp(2.7rem,7.2vw,5.6rem)] font-black leading-[0.9] tracking-[-0.055em]">
            <span className="block text-silver-gradient">GOLDEN</span>
            <span className="block text-gold-gradient">CRAFT</span>
          </h1>

          <div className="mt-5 flex items-center gap-4">
            <span className="h-px w-10 bg-gold/50" />
            <span className="font-display text-[10px] font-bold uppercase tracking-[0.42em] text-neutral-400 sm:text-xs">
              Season III · SMP
            </span>
          </div>

          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-neutral-400 sm:text-base">
            Третий сезон Minecraft-сервера, где нет приватов и страховки. Только ты, твоя база и
            другие игроки. PvP, гриферство и воровство разрешены. Вайпов не будет — история
            сезона пишется один раз.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <ButtonLink
              to="/apply"
              size="lg"
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              Подать заявку
            </ButtonLink>
            <ButtonLink
              to="/#rules"
              size="lg"
              variant="secondary"
              leftIcon={<ShieldCheck className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              Правила сервера
            </ButtonLink>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 text-[11px] font-semibold text-neutral-500">
            <span className="inline-flex items-center gap-2">
              <span className="font-mono text-white">{SERVER_IP}</span>
              <CopyButton value={SERVER_IP} iconOnly label="Скопировать IP сервера" />
            </span>
            <span className="h-3 w-px bg-white/10" aria-hidden="true" />
            <span>{MINECRAFT_VERSION}</span>
            <span className="h-3 w-px bg-white/10" aria-hidden="true" />
            <span>{SERVER_CORE}</span>
            <span className="h-3 w-px bg-white/10" aria-hidden="true" />
            <span>30 мест</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[470px] lg:ml-auto">
          <div
            className="absolute -inset-12 rounded-full bg-gold/[0.08] blur-3xl"
            aria-hidden="true"
          />
          <div className="animate-float-soft-slow relative">
            <div className="relative overflow-hidden rounded-[30px] border border-gold/20 bg-[#0a0a0a]/90 p-5 shadow-card backdrop-blur-xl sm:p-6">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent"
                aria-hidden="true"
              />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                  Access pass // S03
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Active
                </span>
              </div>

              <div className="relative flex h-[270px] items-center justify-center sm:h-[300px]">
                <div
                  className="absolute h-60 w-60 rounded-full border border-gold/[0.09] sm:h-64 sm:w-64"
                  aria-hidden="true"
                />
                <div
                  className="absolute h-44 w-44 animate-spin-slow rounded-full border border-dashed border-gold/[0.16] sm:h-48 sm:w-48"
                  aria-hidden="true"
                />
                <div
                  className="absolute h-32 w-32 rounded-full bg-gold/10 blur-3xl"
                  aria-hidden="true"
                />
                <Cube />
                <div className="absolute bottom-2 left-0 rounded-xl border border-white/10 bg-black/60 px-3 py-2 backdrop-blur">
                  <p className="text-[8px] font-extrabold uppercase tracking-[0.18em] text-neutral-500">
                    Format
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-white">SMP / Hardcore social</p>
                </div>
                <div className="absolute right-0 top-4 rounded-xl border border-gold/20 bg-gold/[0.07] px-3 py-2 backdrop-blur">
                  <p className="text-[8px] font-extrabold uppercase tracking-[0.18em] text-gold/70">
                    Свободно
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-gold">
                    {loading ? '—' : `${stats.availableSeats}/${stats.totalSeats}`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08]">
                {[
                  ['Версия', MINECRAFT_VERSION],
                  ['Ядро', SERVER_CORE],
                  ['Приваты', 'Нет'],
                  ['PvP', 'Без границ'],
                ].map(([label, value]) => (
                  <div key={label} className="bg-[#0c0c0c] px-4 py-3">
                    <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">
                      {label}
                    </p>
                    <p className="mt-1 text-xs font-bold text-neutral-200">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-[10px] font-bold text-neutral-500">
                  <span>Занято мест</span>
                  <span className="font-mono text-neutral-300">
                    {loading ? '—' : `${stats.acceptedCount} / ${stats.totalSeats}`}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className={cn(
                      'h-full rounded-full bg-gold-gradient transition-all duration-700',
                      progress === 0 && 'opacity-40',
                    )}
                    style={{ width: `${Math.max(2, progress)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="absolute -left-3 top-[42%] hidden animate-float-soft rounded-xl border border-white/10 bg-black/70 px-3 py-2 backdrop-blur sm:block">
            <div className="flex items-center gap-2 text-[10px] font-bold text-neutral-300">
              <Sparkles className="h-3.5 w-3.5 text-gold" />
              Season III
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

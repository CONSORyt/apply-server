import { LockKeyhole, Sparkles } from 'lucide-react';
import { Reveal } from '@/components/ui/Reveal';

export function SeasonTeaser() {
  return (
    <section className="pb-20 sm:pb-28">
      <div className="container-shell">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-gold/15 bg-[#0a0a0a] px-6 py-10 sm:px-10 sm:py-12">
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.18]"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(135deg, transparent 0 14px, rgba(255,201,40,0.16) 14px 15px)',
              }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/10 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <span className="eyebrow">
                  <Sparkles className="h-3 w-3" />
                  Season III
                </span>
                <h2 className="mt-4 text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                  Уникальные механики сезона <span className="text-gold-gradient">ещё впереди.</span>
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-400">
                  Мы не раскрываем их заранее. Всё, что нужно для старта, уже на этой странице:
                  правила, формат сервера и форма заявки. Анонсы механик появятся отдельно.
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-gold/20 bg-black/40 px-5 py-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold/10 text-gold">
                  <LockKeyhole className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-neutral-500">
                    Status
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-gold">Будет объявлено позже</p>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

import { ArrowRight, ArrowUpRight, Globe2, LockKeyhole, Mail } from 'lucide-react';
import { MAIN_SITE_URL as SITE_URL, SUPPORT_EMAIL } from '@shared/constants';
import { ButtonLink } from '@/components/ui/Button';
import { Reveal } from '@/components/ui/Reveal';

export function ContactsSection() {
  return (
    <section id="contacts" className="scroll-mt-28 py-20 sm:py-28">
      <div className="container-shell">
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] border border-gold/20 bg-[#0a0a0a] p-6 sm:p-10 lg:p-12">
            <div
              className="pointer-events-none absolute -right-24 -top-28 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(255,201,40,0.16),transparent_65%)] blur-2xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"
              aria-hidden="true"
            />

            <div className="relative grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
              <div>
                <span className="eyebrow">Контакты</span>
                <h2 className="mt-4 text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-4xl">
                  Остались вопросы?
                  <br />
                  <span className="text-gold-gradient">Напишите администрации.</span>
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-400">
                  По вопросам заявок, правил и апелляций используйте почту. Не отправляйте заявку
                  повторно, если уже получили номер — сначала дождитесь решения.
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <a
                    href={`mailto:${SUPPORT_EMAIL}?subject=Golden%20Craft%20Season%203`}
                    className="btn btn-primary btn-md"
                  >
                    <Mail className="h-4 w-4" />
                    {SUPPORT_EMAIL}
                  </a>
                  <a
                    href={SITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-md"
                  >
                    <Globe2 className="h-4 w-4" />
                    goldencraft.fun
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
                  <div className="flex items-start gap-3">
                    <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <div>
                      <p className="text-xs font-bold text-white">Discord и Telegram</p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
                        Не публикуются на сайте. Приватные ссылки отправляются только в письме
                        с одобренной заявкой на указанный email.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">
                    Перед подачей
                  </p>
                  <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-neutral-400">
                    <li className="flex gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold/70" />
                      Проверьте написание Minecraft-ника.
                    </li>
                    <li className="flex gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold/70" />
                      Укажите почту, к которой есть доступ.
                    </li>
                    <li className="flex gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold/70" />
                      Убедитесь, что Discord-никнейм актуален.
                    </li>
                  </ul>
                </div>

                <ButtonLink
                  to="/apply"
                  variant="secondary"
                  className="w-full"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Перейти к заявке
                </ButtonLink>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

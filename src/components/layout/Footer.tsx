import { ArrowUpRight, Globe2, Mail, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  MINECRAFT_VERSION,
  SERVER_CORE,
  SERVER_IP,
  MAIN_SITE_URL as SITE_URL,
  SUPPORT_EMAIL,
} from '@shared/constants';
import { Logo } from '@/components/ui/Logo';
import { CopyButton } from '@/components/ui/CopyButton';

const YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="relative mt-24 border-t border-white/[0.07] bg-[#070707]">
      <div className="container-shell py-14 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_0.8fr_0.9fr_1fr]">
          <div>
            <Logo />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-neutral-500">
              Третий сезон SMP-сервера Golden Craft. Ограниченный набор, честная игра и мир,
              в котором решения имеют последствия.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Season III
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-neutral-500">
              Навигация
            </h3>
            <ul className="mt-5 space-y-3 text-sm">
              {[
                { label: 'О сервере', to: '/#server' },
                { label: 'Отбор игроков', to: '/#selection' },
                { label: 'Правила', to: '/#rules' },
                { label: 'Подать заявку', to: '/apply' },
                { label: 'Конфиденциальность', to: '/privacy' },
              ].map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group inline-flex items-center gap-1.5 text-neutral-400 transition hover:text-gold"
                  >
                    {item.label}
                    <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-neutral-500">
              Сервер
            </h3>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-neutral-500">Версия</dt>
                <dd className="font-semibold text-neutral-300">{MINECRAFT_VERSION}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-neutral-500">Ядро</dt>
                <dd className="font-semibold text-neutral-300">{SERVER_CORE}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-neutral-500">Формат</dt>
                <dd className="font-semibold text-neutral-300">SMP</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-neutral-500">IP</dt>
                <dd className="flex items-center gap-1.5 font-mono text-xs font-medium text-gold">
                  {SERVER_IP}
                  <CopyButton value={SERVER_IP} iconOnly label="Скопировать IP" />
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-neutral-500">
              Контакты
            </h3>
            <ul className="mt-5 space-y-3 text-sm">
              <li>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="inline-flex items-center gap-2 text-neutral-400 transition hover:text-gold"
                >
                  <Mail className="h-4 w-4 text-neutral-600" />
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li>
                <a
                  href={SITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-neutral-400 transition hover:text-gold"
                >
                  <Globe2 className="h-4 w-4 text-neutral-600" />
                  goldencraft.fun
                </a>
              </li>
              <li>
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-2 text-neutral-600 transition hover:text-neutral-300"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Для администрации
                </Link>
              </li>
            </ul>
            <p className="mt-5 text-[11px] leading-relaxed text-neutral-600">
              Discord и Telegram не публикуются на сайте. Ссылки на них отправляются только
              одобренным игрокам на указанную почту.
            </p>
          </div>
        </div>

        <div className="divider mt-12" />

        <div className="mt-6 flex flex-col gap-4 text-[11px] leading-relaxed text-neutral-600 sm:flex-row sm:items-center sm:justify-between">
          <p>© {YEAR} Golden Craft. Все права защищены.</p>
          <p className="max-w-xl sm:text-right">
            Minecraft является товарным знаком Mojang Studios. Сайт не связан с Mojang Studios
            или Microsoft.
          </p>
        </div>
      </div>
    </footer>
  );
}

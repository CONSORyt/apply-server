import {
  ArrowUpRight,
  HandCoins,
  Mic,
  Pickaxe,
  RotateCcw,
  ShieldOff,
  Swords,
  Wifi,
} from 'lucide-react';
import {
  MINECRAFT_VERSION,
  SERVER_CORE,
  SERVER_IP,
} from '@shared/constants';
import { CopyButton } from '@/components/ui/CopyButton';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';

const FEATURES = [
  {
    icon: ShieldOff,
    title: 'Без приватов',
    text: 'Нет защищённых территорий и «безопасных зон». Всё, что ты построил, можно потерять.',
  },
  {
    icon: Swords,
    title: 'PvP без ограничений',
    text: 'Сражения разрешены где угодно и когда угодно. Никаких дуэльных флагов и правил вежливости.',
  },
  {
    icon: Pickaxe,
    title: 'Гриферство разрешено',
    text: 'Разрушение построек — часть игры. Это SMP, а не творческий режим с охраной.',
  },
  {
    icon: HandCoins,
    title: 'Воровство разрешено',
    text: 'Открытый сундук — общий сундук. Защищай ресурсы, прячь базу и выбирай соседей.',
  },
  {
    icon: RotateCcw,
    title: 'Без вайпов',
    text: 'Сезон не будет обнулён. История мира, постройки и последствия решений останутся.',
  },
  {
    icon: Wifi,
    title: 'Донаты и поддержка',
    text: 'На сервере есть донат-магазин. Он не отменяет правила и не даёт безнаказанности.',
  },
];

const PLUGINS = [
  {
    name: 'Strength SMP',
    tag: 'S1 & S2',
    text: 'Проверенная механика, знакомая по первым двум сезонам Golden Craft.',
    icon: Swords,
  },
  {
    name: 'Simple Voice Chat',
    tag: 'Voice',
    text: 'Живое общение прямо в игре. Те же правила уважения, что и в текстовом чате.',
    icon: Mic,
  },
];

export function ServerSection() {
  return (
    <section id="server" className="scroll-mt-28 py-20 sm:py-28">
      <div className="container-shell">
        <Reveal>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <SectionHeading
              eyebrow="О сервере"
              title={
                <>
                  Мир без страховки.
                  <br />
                  <span className="text-gold-gradient">Решения с последствиями.</span>
                </>
              }
              description="Golden Craft — долгосрочный SMP на Paper. Мы не прячем игроков друг от друга за приватами и не отменяем последствия их решений."
            />
            <a
              href="https://goldencraft.fun"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 text-xs font-bold text-neutral-400 transition hover:text-gold"
            >
              Официальный сайт
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-[0.92fr_1.08fr]">
          <Reveal className="h-full">
            <div className="surface-gold relative flex h-full flex-col overflow-hidden rounded-3xl p-6 sm:p-8">
              <div
                className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold/10 blur-3xl"
                aria-hidden="true"
              />
              <div className="relative">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-gold/80">
                    Server // 03
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Online
                  </span>
                </div>

                <h3 className="mt-8 max-w-sm text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                  Здесь нельзя спрятаться за табличкой «Private».
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-neutral-400">
                  Ты сам выбираешь, кому доверять. Альянсы, конфликты, месть и восстановление —
                  всё это часть одного долгого сезона.
                </p>

                <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.08]">
                  {[
                    ['Версия', MINECRAFT_VERSION],
                    ['Ядро', SERVER_CORE],
                    ['Формат', 'SMP'],
                    ['Мест', '30'],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-[#0c0c0c]/95 px-4 py-3.5">
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-neutral-600">
                        {label}
                      </p>
                      <p className="mt-1 text-sm font-bold text-neutral-200">{value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-auto pt-8">
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-neutral-600">
                    IP сервера
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-gold/20 bg-black/35 px-4 py-3">
                    <code className="truncate font-mono text-sm font-bold text-gold">
                      {SERVER_IP}
                    </code>
                    <CopyButton value={SERVER_IP} iconOnly label="Скопировать IP" />
                  </div>
                </div>
              </div>
            </div>
          </Reveal>

          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <Reveal key={feature.title} delay={index * 50}>
                  <article className="group h-full rounded-2xl border border-white/[0.08] bg-[#0c0c0c]/70 p-5 transition duration-300 hover:-translate-y-1 hover:border-gold/25 hover:bg-[#101010]">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold/20 bg-gold/[0.08] text-gold transition group-hover:border-gold/40 group-hover:bg-gold/[0.12]">
                      <Icon className="h-[18px] w-[18px]" />
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-white">{feature.title}</h3>
                    <p className="mt-2 text-[12px] leading-relaxed text-neutral-500">
                      {feature.text}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>

        <Reveal className="mt-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {PLUGINS.map((plugin) => {
              const Icon = plugin.icon;
              return (
                <div
                  key={plugin.name}
                  className="flex items-start gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5 transition hover:border-gold/20"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-gold">
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-white">{plugin.name}</h4>
                      <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-neutral-500">
                        {plugin.tag}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">{plugin.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

import { useState } from 'react';
import {
  ChevronDown,
  Gavel,
  KeyRound,
  Mic,
  ScrollText,
  ShieldCheck,
  Swords,
} from 'lucide-react';
import { SUPPORT_EMAIL } from '@shared/constants';
import { ButtonLink } from '@/components/ui/Button';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { cn } from '@/lib/utils';

interface RuleGroup {
  title: string;
  icon: typeof ShieldCheck;
  rules: string[];
}

const RULE_GROUPS: RuleGroup[] = [
  {
    title: 'Общие правила',
    icon: ScrollText,
    rules: [
      'Уважайте игроков и администрацию. Оскорбления, травля, угрозы, доксинг и разжигание ненависти запрещены.',
      'Запрещены читы, x-ray, автокликеры, макросы и любые модификации, дающие нечестное преимущество. Разрешены оптимизационные моды и голосовой чат.',
      'Запрещены дюпы, эксплойты, лаг-машины и любые действия, которые ломают работу сервера или экономики.',
      'Запрещена реклама других серверов и проектов, продажа игровых ценностей за реальные деньги вне донат-магазина и выдача себя за администрацию.',
      'Не публикуйте чужие персональные данные. Конфликты внутри игры остаются внутри игры.',
    ],
  },
  {
    title: 'PvP, территория и имущество',
    icon: Swords,
    rules: [
      'PvP разрешён без ограничений. На сервере нет приватов, безопасных зон и защиты построек.',
      'Гриферство и воровство разрешены. Потеря базы, ресурсов или вещей — часть игрового процесса.',
      'Разрешено строить ловушки, устраивать засады, объединяться в альянсы и вести войны. Запрещены только читы и технические эксплойты.',
      'Запрещены атаки на инфраструктуру, DDoS, попытки взлома аккаунтов и обход блокировок через альтернативные аккаунты.',
      'Не переносите игровой конфликт в реальную жизнь и не используйте личные данные игроков как оружие.',
    ],
  },
  {
    title: 'Голосовой чат',
    icon: Mic,
    rules: [
      'Simple Voice Chat подчиняется тем же правилам уважения, что и текстовый чат.',
      'Запрещены earrape, шумовые атаки, музыка без согласия окружающих и намеренный срыв общения.',
      'Не преследуйте игроков в голосовых каналах и не используйте голос для угроз или травли.',
      'Администрация вправе ограничить доступ к голосовому чату при систематических нарушениях.',
    ],
  },
  {
    title: 'Аккаунты и безопасность',
    icon: KeyRound,
    rules: [
      'Администрация никогда не запрашивает пароль от Minecraft или почты. Никому не передавайте свои данные для входа.',
      'Используйте собственный аккаунт. Ответственность за действия на аккаунте несёт его владелец.',
      'Нашли уязвимость или баг — сообщите администрации. Использовать их для получения преимущества запрещено.',
      'Фишинг, подмена ссылок, вредоносные файлы и попытки получить доступ к чужим аккаунтам запрещены.',
    ],
  },
  {
    title: 'Наказания и апелляции',
    icon: Gavel,
    rules: [
      'Нарушения рассматривает администрация. Мера воздействия зависит от тяжести и систематичности нарушения.',
      'Решение по заявке или блокировке можно обжаловать по почте — опишите ситуацию и приложите доказательства.',
      'Попытка обойти наказание через новый аккаунт, заявку или альтернативный ник приведёт к повторной блокировке.',
      'Правила могут дополняться. Актуальная версия всегда опубликована на этой странице.',
    ],
  },
];

export function RulesSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="rules" className="scroll-mt-28 border-y border-white/[0.06] bg-[#080808] py-20 sm:py-28">
      <div className="container-shell">
        <div className="grid gap-12 lg:grid-cols-[0.78fr_1.22fr] lg:gap-16">
          <div>
            <Reveal>
              <SectionHeading
                eyebrow="Правила"
                title={
                  <>
                    Свобода есть.
                    <br />
                    <span className="text-gold-gradient">Вседозволенности — нет.</span>
                  </>
                }
                description="Внутри игры разрешено почти всё, кроме читов, эксплойтов и перехода на личности. Эти правила защищают сам сервер и людей за экранами."
              />
            </Reveal>

            <Reveal delay={100}>
              <div className="surface-gold mt-8 rounded-2xl p-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                  <div>
                    <p className="text-sm font-bold text-white">Главное, что нужно понять</p>
                    <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                      Гриферство, воровство и PvP разрешены. Приватов нет. Если ты потерял базу
                      или ресурсы в игре — это не повод для жалобы. Нарушением являются читы,
                      эксплойты, травля и атаки вне игры.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={160}>
              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink to="/apply" size="sm">
                  Принять правила и подать заявку
                </ButtonLink>
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Вопрос%20по%20правилам%20Golden%20Craft`}
                  className="btn btn-ghost btn-sm"
                >
                  Задать вопрос
                </a>
              </div>
            </Reveal>
          </div>

          <div className="space-y-3">
            {RULE_GROUPS.map((group, index) => {
              const isOpen = openIndex === index;
              const Icon = group.icon;
              return (
                <Reveal key={group.title} delay={index * 45}>
                  <div
                    className={cn(
                      'overflow-hidden rounded-2xl border transition-colors',
                      isOpen
                        ? 'border-gold/25 bg-[#0d0d0d]'
                        : 'border-white/[0.07] bg-[#0b0b0b]/70 hover:border-white/15',
                    )}
                  >
                    <button
                      type="button"
                      className="flex w-full items-center gap-4 px-5 py-4 text-left sm:px-6 sm:py-5"
                      onClick={() => setOpenIndex(isOpen ? null : index)}
                      aria-expanded={isOpen}
                      aria-controls={`rules-panel-${index}`}
                    >
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition',
                          isOpen
                            ? 'border-gold/30 bg-gold/10 text-gold'
                            : 'border-white/10 bg-white/[0.03] text-neutral-500',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="flex-1">
                        <span className="flex items-center gap-3">
                          <span className="font-mono text-[9px] font-medium text-neutral-600">
                            0{index + 1}
                          </span>
                          <span className="text-sm font-bold text-white sm:text-[15px]">
                            {group.title}
                          </span>
                        </span>
                      </span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-300',
                          isOpen && 'rotate-180 text-gold',
                        )}
                      />
                    </button>
                    <div
                      id={`rules-panel-${index}`}
                      className={cn(
                        'grid transition-[grid-template-rows,opacity] duration-300',
                        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                      )}
                    >
                      <div className="overflow-hidden">
                        <ul className="space-y-3 border-t border-white/[0.06] px-5 py-5 sm:px-6">
                          {group.rules.map((rule) => (
                            <li key={rule} className="flex gap-3 text-xs leading-relaxed text-neutral-400">
                              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold/70" />
                              <span>{rule}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

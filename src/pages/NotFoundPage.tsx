import { ArrowLeft, Compass } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { usePageMeta } from '@/lib/seo';

export function NotFoundPage() {
  usePageMeta({
    title: 'Страница не найдена — Golden Craft Season 3',
    description: 'Запрошенная страница Golden Craft Season 3 не найдена.',
    path: '/404',
    noindex: true,
  });

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-6 py-20">
      <div className="max-w-md text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-gold/20 bg-gold/[0.06] text-gold">
          <Compass className="h-7 w-7" />
        </div>
        <p className="mt-6 font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-neutral-600">
          404 // lost in the world
        </p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl">
          Такой страницы нет
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-neutral-400">
          Возможно, ссылка устарела или в адресе опечатка. Вернитесь на главную — там есть всё
          для подачи заявки.
        </p>
        <ButtonLink
          to="/"
          className="mt-7"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          На главную
        </ButtonLink>
      </div>
    </div>
  );
}

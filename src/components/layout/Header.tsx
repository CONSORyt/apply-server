import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { label: 'Сервер', href: '/#server' },
  { label: 'Отбор', href: '/#selection' },
  { label: 'Правила', href: '/#rules' },
  { label: 'Контакты', href: '/#contacts' },
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    document.body.classList.toggle('menu-open', mobileOpen);
    return () => document.body.classList.remove('menu-open');
  }, [mobileOpen]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled || mobileOpen
          ? 'border-b border-white/[0.07] bg-ink/90 shadow-[0_16px_50px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl'
          : 'bg-transparent',
      )}
    >
      <div className="container-shell flex h-[72px] items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Основная навигация">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className="rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-400 transition hover:bg-white/[0.04] hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/admin"
            className="hidden rounded-full px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-600 transition hover:text-neutral-300 xl:inline-flex"
          >
            Админ
          </Link>
          <ButtonLink
            to="/apply"
            size="sm"
            className="hidden sm:inline-flex"
            rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
          >
            Подать заявку
          </ButtonLink>
          <button
            type="button"
            onClick={() => setMobileOpen((value) => !value)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white transition hover:border-gold/40 hover:text-gold lg:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div
        id="mobile-navigation"
        className={cn(
          'overflow-hidden border-t border-white/[0.06] bg-ink/95 backdrop-blur-xl transition-[max-height,opacity] duration-300 lg:hidden',
          mobileOpen ? 'max-h-[520px] opacity-100' : 'max-h-0 opacity-0',
        )}
      >
        <nav className="container-shell flex flex-col py-4" aria-label="Мобильная навигация">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className="flex items-center justify-between border-b border-white/[0.06] py-4 text-sm font-bold text-neutral-300 transition hover:text-gold"
            >
              {item.label}
              <ArrowUpRight className="h-4 w-4 text-neutral-600" />
            </Link>
          ))}
          <Link
            to="/admin"
            className="border-b border-white/[0.06] py-4 text-xs font-bold uppercase tracking-[0.16em] text-neutral-600 transition hover:text-neutral-300"
          >
            Для администрации
          </Link>
          <ButtonLink
            to="/apply"
            className="mt-5 w-full"
            size="lg"
            rightIcon={<ArrowUpRight className="h-4 w-4" />}
          >
            Подать заявку
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}

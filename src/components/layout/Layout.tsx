import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';

export function Layout() {
  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none fixed inset-0 z-0 grid-bg opacity-50" aria-hidden="true" />
      <div className="noise-overlay" aria-hidden="true" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-gold focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-ink"
        >
          Перейти к содержимому
        </a>
        <Header />
        <main id="main-content" className="flex-1 pt-[72px]">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  );
}

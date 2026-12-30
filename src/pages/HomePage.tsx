import { usePageMeta } from '@/lib/seo';
import { usePublicStats } from '@/hooks/usePublicStats';
import { Hero } from '@/components/home/Hero';
import { Ticker } from '@/components/home/Ticker';
import { ServerSection } from '@/components/home/ServerSection';
import { SelectionSection } from '@/components/home/SelectionSection';
import { SeasonTeaser } from '@/components/home/SeasonTeaser';
import { RulesSection } from '@/components/home/RulesSection';
import { ContactsSection } from '@/components/home/ContactsSection';

export function HomePage() {
  const { stats, loading } = usePublicStats();

  usePageMeta({
    title: 'Golden Craft Season 3 — заявка на Minecraft-сервер',
    description:
      'Golden Craft Season 3 — SMP-сервер Minecraft 1.21.11 на Paper. 30 мест, PvP без ограничений, гриферство и воровство разрешены, приватов нет. Подайте заявку на участие.',
    path: '/',
  });

  return (
    <>
      <Hero stats={stats} loading={loading} />
      <Ticker />
      <ServerSection />
      <SelectionSection stats={stats} loading={loading} />
      <SeasonTeaser />
      <RulesSection />
      <ContactsSection />
    </>
  );
}

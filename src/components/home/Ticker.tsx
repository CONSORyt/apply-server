const ITEMS = [
  'PvP без ограничений',
  'Гриферство разрешено',
  'Приватов нет',
  'Воровство разрешено',
  'Вайпов не будет',
  '30 мест',
  'Simple Voice Chat',
  'Strength SMP',
  'Paper 1.21.11',
];

function Row() {
  return (
    <div className="flex shrink-0 items-center">
      {ITEMS.map((item) => (
        <span key={item} className="flex items-center">
          <span className="whitespace-nowrap px-6 text-[11px] font-extrabold uppercase tracking-[0.18em] sm:px-8 sm:text-xs">
            {item}
          </span>
          <span className="h-1.5 w-1.5 rotate-45 bg-ink/60" aria-hidden="true" />
        </span>
      ))}
    </div>
  );
}

export function Ticker() {
  return (
    <div
      className="relative z-10 -rotate-1 border-y border-black/20 bg-gold py-3.5 text-ink shadow-[0_12px_60px_-30px_rgba(255,201,40,0.7)]"
      aria-hidden="true"
    >
      <div className="ticker-track">
        <Row />
        <Row />
      </div>
    </div>
  );
}

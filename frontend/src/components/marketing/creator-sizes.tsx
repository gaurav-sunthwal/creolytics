const LOW = 1_000, HIGH = 10_000_000;
/** Where a follower count sits between 1K and 1Cr, in percent. Each step along the scale is ten times the last. */
const at = (n: number) => (Math.log10(n / LOW) / Math.log10(HIGH / LOW)) * 100;

// The same sizes as in the app (components/client/key-numbers.tsx).
const sizes: [name: string, from: number, to: number, range: string, note: string][] = [
  ["Nano", 1_000, 10_000, "1K to 10K", "Close-knit audiences that reply"],
  ["Micro", 10_000, 100_000, "10K to 1L", "The usual first campaign"],
  ["Macro", 100_000, 500_000, "1L to 5L", "Reach with room to negotiate"],
  ["Mega", 500_000, 1_000_000, "5L to 10L", "For launches and big moments"],
  ["Celebrity", 1_000_000, HIGH, "Over 10L", "Names your audience already knows"],
];
const ticks: [string, number][] = [["1K", 1_000], ["10K", 10_000], ["1L", 100_000], ["10L", 1_000_000], ["1Cr", HIGH]];
const others = [
  ["Rising creators", "Growing fast this month, before the rate goes up"],
  ["Tier 2 cities", "Indore, Kochi, Surat and more, where metros don't reach"],
  ["Regional languages", "Marathi, Tamil, Malayalam, Punjabi and others"],
];

/** Creator sizes drawn on one follower scale, then the other ways to sort. */
export function CreatorSizes() {
  return (
    <div>
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <div aria-hidden className="relative mb-3 h-5 text-small text-muted-foreground sm:ml-64">
          {ticks.map(([t, n], i) => <span key={t} className={i === 0 ? "absolute left-0" : i === ticks.length - 1 ? "absolute right-0" : "absolute -translate-x-1/2"} style={i % (ticks.length - 1) ? { left: `${at(n)}%` } : undefined}>{t}</span>)}
        </div>
        <ul className="relative">
          <li aria-hidden role="presentation" className="absolute inset-y-0 right-0 left-0 sm:left-64">{ticks.map(([t, n]) => <span key={t} className="absolute inset-y-0 w-px bg-border" style={{ left: `${at(n)}%` }} />)}</li>
          {sizes.map(([name, from, to, range, note], i) => (
            <li key={name} className="relative py-3 sm:grid sm:grid-cols-[15rem_minmax(0,1fr)] sm:items-center sm:gap-4">
              <div className="relative w-fit bg-card pr-3 max-sm:mb-2"><h3 className="text-[17px] tracking-normal">{name}</h3><p className="text-small text-muted-foreground">{note}</p></div>
              <div className="relative h-10">
                <div className="grow-x absolute inset-y-0 rounded-md bg-primary" style={{ left: `${at(from)}%`, width: `${at(to) - at(from)}%`, "--i": i } as React.CSSProperties} />
                {/* Beside its bar, on whichever side has room. */}
                <span className="figures absolute inset-y-0 flex items-center px-2.5 text-small font-medium whitespace-nowrap" style={at(to) > 60 ? { right: `${100 - at(from)}%` } : { left: `${at(to)}%` }}><span className="bg-card px-1">{range}</span></span>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-small text-muted-foreground">Followers, where each step is ten times the last</p>
      </div>
      <dl className="mt-10 grid gap-x-8 sm:grid-cols-3">
        {others.map(([t, d], i) => <div key={t} className="reveal border-t border-border-strong py-5" style={{ "--i": i } as React.CSSProperties}><dt className="text-lg font-medium">{t}</dt><dd className="mt-1 text-pretty text-body">{d}</dd></div>)}
      </dl>
    </div>
  );
}

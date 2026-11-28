export default function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-surface p-5 ${className}`}>
      {title && <h2 className="mb-4 text-base font-semibold text-ink">{title}</h2>}
      {children}
    </section>
  );
}

export const inputCls =
  "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink tabular-nums outline-none focus:border-violet focus:ring-2 focus:ring-violet/25";
export const btnCls =
  "rounded-lg bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet disabled:cursor-not-allowed disabled:opacity-50";

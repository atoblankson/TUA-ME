export default function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`glass-panel rounded-[24px] p-6 ${className}`}>
      {title && <h2 className="mb-4 text-lg font-semibold tracking-tight text-ink">{title}</h2>}
      {children}
    </section>
  );
}

export const inputCls =
  "mt-1 w-full rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 text-sm text-ink tabular-nums shadow-xs outline-none transition focus:border-pink-400 focus:ring-2 focus:ring-pink-300/40";
export const btnCls =
  "rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-pink-500/20 transition hover:-translate-y-0.5 hover:from-pink-600 hover:to-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0";

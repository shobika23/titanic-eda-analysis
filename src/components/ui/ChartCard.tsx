import type { ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  controls?: ReactNode;
  footnote?: string;
  children: ReactNode;
  className?: string;
}

export function ChartCard({ title, subtitle, controls, footnote, children, className = '' }: ChartCardProps) {
  return (
    <section
      className={`bg-white border border-slate-200 rounded-lg p-5 md:p-6 flex flex-col print-break-avoid ${className}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-5">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold text-slate-900 leading-snug">{title}</h2>
          {subtitle ? <p className="text-[13px] text-slate-500 mt-0.5 leading-snug">{subtitle}</p> : null}
        </div>
        {controls ? <div className="shrink-0">{controls}</div> : null}
      </div>
      <div className="flex-1 min-w-0">{children}</div>
      {footnote ? (
        <p className="mt-4 pt-3 border-t border-slate-100 text-[12px] text-slate-500 leading-relaxed">
          {footnote}
        </p>
      ) : null}
    </section>
  );
}

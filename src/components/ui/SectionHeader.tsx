import type { ReactNode } from 'react';

interface SectionHeaderProps {
  kicker?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function SectionHeader({ kicker, title, description, actions }: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-4 pb-6 border-b border-slate-200 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        {kicker ? <p className="text-[13px] font-medium text-slate-500 mb-1.5">{kicker}</p> : null}
        <h1 className="text-2xl md:text-[28px] font-bold tracking-tight text-slate-900 leading-tight">
          {title}
        </h1>
        <p className="mt-2 text-[14px] md:text-[15px] text-slate-600 leading-relaxed">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div> : null}
    </div>
  );
}

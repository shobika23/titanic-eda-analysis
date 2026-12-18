import type { ReactNode } from 'react';

interface EmptyDataStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyDataState({ title, description, action }: EmptyDataStateProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">{description}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

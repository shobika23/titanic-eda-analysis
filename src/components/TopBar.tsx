import { Menu, Upload } from 'lucide-react';
import type { SectionId } from '../types/eda';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  active: SectionId;
  onOpenMobile: () => void;
  onNavigateUpload: () => void;
  onNavigateHome: () => void;
}

export function TopBar({ active, onOpenMobile, onNavigateUpload, onNavigateHome }: TopBarProps) {
  const current = NAV_ITEMS.find((n) => n.id === active);
  const label = current?.label ?? 'Home Dashboard';

  return (
    <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-md text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13.5px] min-w-0">
          <button
            type="button"
            onClick={onNavigateHome}
            className="text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 hidden sm:inline"
          >
            InternCircle Project 01
          </button>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-slate-900 truncate">{label}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {active !== 'upload' ? (
          <button
            type="button"
            onClick={onNavigateUpload}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2D59]"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Upload CSV
          </button>
        ) : null}
      </div>
    </header>
  );
}

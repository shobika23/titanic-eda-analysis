import { useEffect } from 'react';
import {
  BarChart3,
  BookOpen,
  FileText,
  Home,
  Lightbulb,
  PieChart,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type { SectionId } from '../types/eda';
import { formatInt } from '../lib/stats';

export interface NavItem {
  id: SectionId;
  label: string;
  group: 'Workspace' | 'Analysis' | 'Deliverables';
  icon: typeof Home;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home Dashboard', group: 'Workspace', icon: Home },
  { id: 'upload', label: 'Dataset Upload', group: 'Workspace', icon: Upload },
  { id: 'inspection', label: 'Data Inspection', group: 'Workspace', icon: Search },
  { id: 'cleaning', label: 'Data Cleaning', group: 'Workspace', icon: SlidersHorizontal },
  { id: 'eda', label: 'Exploratory Analysis', group: 'Analysis', icon: BarChart3 },
  { id: 'insights', label: 'Key Insights', group: 'Analysis', icon: Lightbulb },
  { id: 'analytics', label: 'Visual Analytics', group: 'Analysis', icon: PieChart },
  { id: 'report', label: 'Final Report', group: 'Deliverables', icon: FileText },
  { id: 'notebook', label: 'Python Notebook', group: 'Deliverables', icon: BookOpen },
];

interface SidebarProps {
  active: SectionId;
  onSelect: (id: SectionId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  datasetName: string | null;
  rowCount: number;
  colCount: number;
  cleaningEnabled: boolean;
}

export function Sidebar({
  active,
  onSelect,
  mobileOpen,
  onCloseMobile,
  datasetName,
  rowCount,
  colCount,
  cleaningEnabled,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const groups: Array<NavItem['group']> = ['Workspace', 'Analysis', 'Deliverables'];

  const handleNavigate = (id: SectionId) => {
    onSelect(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#0A1D37] text-slate-100 select-none">
      <div className="flex items-center justify-between h-14 px-5 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleNavigate('home')}
          className="text-[16px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-display focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white rounded"
        >
          Titanic EDA
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Primary sections" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group}>
            <p className="px-3 mb-1.5 text-[12px] font-medium text-slate-400">{group}</p>
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const isActive = active === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13.5px] font-medium transition-colors duration-150 whitespace-nowrap text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${
                        isActive
                          ? 'bg-[#183863] text-white'
                          : 'text-slate-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0 opacity-85" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-5 py-4 border-t border-white/10 text-[12px] text-slate-300 space-y-1 shrink-0">
        <p className="font-medium text-white truncate" title={datasetName ?? 'No dataset loaded'}>
          {datasetName ?? 'No dataset loaded'}
        </p>
        {datasetName ? (
          <p className="text-slate-400 tabular-nums">
            {formatInt(rowCount)} rows · {colCount} cols · {cleaningEnabled ? 'Cleaned' : 'Raw'}
          </p>
        ) : (
          <p className="text-slate-400">Upload a CSV or load sample</p>
        )}
        <p className="text-slate-400 pt-1">Browser JS · Notebook included</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 z-30 no-print border-r border-[#061326]">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen ? (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print" role="dialog" aria-modal="true" aria-label="Navigation">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[82vw] h-full shadow-xl">{navContent}</div>
        </div>
      ) : null}
    </>
  );
}

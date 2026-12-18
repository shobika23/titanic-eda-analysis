import { useState } from 'react';
import { ArrowRight, BookOpen, Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CleaningResult, EdaResults, ParsedDataset, SectionId } from '../../types/eda';
import { formatInt, formatPct } from '../../lib/stats';
import { ChartCard } from '../ui/ChartCard';

const HERO_BLUEPRINT_SRC = '/src/assets/images/titanic_naval_blueprint_1797573519667.jpg';

interface HomeDashboardProps {
  dataset: ParsedDataset;
  cleaning: CleaningResult;
  eda: EdaResults;
  onNavigate: (id: SectionId) => void;
  onDownloadNotebook: () => void;
}

export function HomeDashboard({
  dataset,
  cleaning,
  eda,
  onNavigate,
  onDownloadNotebook,
}: HomeDashboardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const snapshotData = [
    ...eda.byGender.map((g) => ({ name: g.label, rate: g.survivalRate, detail: `${g.survived}/${g.total}`, group: 'gender' })),
    ...eda.byClass.map((c) => ({ name: c.label, rate: c.survivalRate, detail: `${c.survived}/${c.total}`, group: 'class' })),
  ];

  const pipelineRows: Array<{
    step: string;
    metric: string;
    status: string;
    tone: string;
    target: SectionId;
  }> = [
    {
      step: '01. Dataset Loaded',
      metric: `${formatInt(cleaning.before.rows)} rows × ${cleaning.before.cols} cols`,
      status: dataset.schemaKind === 'seaborn' ? 'Seaborn schema' : dataset.schemaKind === 'kaggle' ? 'Kaggle schema' : 'Custom CSV',
      tone: 'text-slate-700',
      target: 'upload',
    },
    {
      step: '02. Missing Values Diagnosed',
      metric: `${formatInt(cleaning.before.totalMissingCells)} raw missing cells`,
      status: `${cleaning.after.totalMissingCells === 0 ? '0 remaining' : `${formatInt(cleaning.after.totalMissingCells)} remaining`}`,
      tone: cleaning.after.totalMissingCells === 0 ? 'text-[#0D7A5F]' : 'text-[#B45309]',
      target: 'inspection',
    },
    {
      step: '03. Data Cleaning Rules',
      metric: `${formatInt(cleaning.ageFilledTotal)} ages filled · ${cleaning.droppedColumn ? `${cleaning.droppedColumn} dropped` : 'no drop'}`,
      status: cleaning.anyStepEnabled ? 'Active' : 'Raw view',
      tone: cleaning.anyStepEnabled ? 'text-[#0D7A5F]' : 'text-slate-600',
      target: 'cleaning',
    },
    {
      step: '04. Duplicate Records',
      metric: `${formatInt(cleaning.duplicatesFound)} exact duplicate rows`,
      status: cleaning.duplicatesRemoved > 0 ? `${formatInt(cleaning.duplicatesRemoved)} removed` : 'Retained for review',
      tone: 'text-slate-700',
      target: 'cleaning',
    },
    {
      step: '05. Final Report & Notebook',
      metric: '10-section PDF · Executable .ipynb',
      status: 'Ready to export',
      tone: 'text-[#0F2D59]',
      target: 'report',
    },
  ];

  const kpis = [
    {
      label: 'Total Passengers',
      value: formatInt(eda.total),
      detail: `${dataset.fileName} · ${cleaning.after.cols} active columns`,
      valueClass: 'text-slate-900',
    },
    {
      label: 'Total Survivors',
      value: formatInt(eda.survivors),
      detail: eda.withSurvival > 0 ? `Survived = 1 (${formatPct(eda.survivalRate, 1)})` : 'No survival column',
      valueClass: 'text-[#0F2D59]',
    },
    {
      label: 'Total Non-Survivors',
      value: formatInt(eda.nonSurvivors),
      detail: eda.withSurvival > 0 ? `Survived = 0 (${formatPct(eda.nonSurvivalRate, 1)})` : 'No survival column',
      valueClass: 'text-slate-800',
    },
    {
      label: 'Overall Survival Rate',
      value: eda.withSurvival > 0 ? formatPct(eda.survivalRate, 1) : '—',
      detail:
        eda.unknownSurvived > 0
          ? `${formatInt(eda.unknownSurvived)} rows missing outcome`
          : `${formatInt(eda.survivors)} of ${formatInt(eda.withSurvival)} recorded`,
      valueClass: 'text-[#0D7A5F]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial 2-column hero split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="lg:col-span-7 p-6 md:p-9 lg:p-10 flex flex-col justify-between gap-6">
          <div>
            <p className="text-[13px] font-medium text-slate-500">
              InternCircle · Project 01 · Exploratory Data Analysis
            </p>
            <h1 className="mt-2.5 text-[28px] sm:text-[34px] lg:text-[38px] font-bold tracking-tight text-slate-900 leading-[1.14]">
              Titanic Exploratory Data Analysis
            </h1>
            <p className="mt-4 text-[15px] text-slate-600 leading-relaxed max-w-2xl">
              An interactive statistical workspace for inspecting the Titanic passenger dataset,
              cleaning missing records without discarding rows blindly, uncovering survival
              patterns across demographics and fare classes, and exporting a structured PDF report
              alongside an executable Python Pandas notebook.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('eda')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[14px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2D59]"
              >
                Explore Analysis
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cleaning')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-[14px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                Inspect & Clean Data
              </button>
              <button
                type="button"
                onClick={onDownloadNotebook}
                className="inline-flex items-center gap-2 px-3 py-2.5 text-[13.5px] font-medium text-[#0F2D59] hover:underline whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                Download .ipynb
              </button>
            </div>

            <p className="text-[12.5px] text-slate-500 leading-relaxed pt-3 border-t border-slate-100">
              Live metrics update automatically when you upload any CSV. Interactive calculations
              run in JavaScript using Pandas-equivalent logic; download the Python notebook to
              execute Pandas, NumPy, Matplotlib, and Seaborn directly.
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0A1D37] relative flex items-center justify-center min-h-[220px] lg:min-h-0 p-4 lg:p-6">
          {!imgFailed ? (
            <img
              src={HERO_BLUEPRINT_SRC}
              alt="Archival white-line side-elevation naval blueprint of a 1912 four-funnel ocean liner on deep navy blue"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full max-h-[280px] lg:max-h-none object-contain"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-200 px-6 py-10 text-center border border-white/15 rounded">
              <svg viewBox="0 0 320 90" className="w-full max-w-[260px] text-slate-200/90" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <path d="M22 60 L296 60 L276 76 L38 76 Z" />
                <path d="M58 60 L66 44 L244 44 L256 60" />
                <rect x="96" y="22" width="12" height="22" transform="skewX(-8)" />
                <rect x="130" y="22" width="12" height="22" transform="skewX(-8)" />
                <rect x="164" y="22" width="12" height="22" transform="skewX(-8)" />
                <rect x="198" y="22" width="12" height="22" transform="skewX(-8)" />
                <line x1="12" y1="76" x2="308" y2="76" strokeDasharray="3 3" opacity="0.5" />
              </svg>
              <p className="mt-3 text-xs text-slate-300">RMS Titanic · 1912 Passenger Manifest</p>
            </div>
          )}
        </div>
      </section>

      {/* Full-width 4-column KPI strip */}
      <section
        aria-label="Key passenger statistics"
        className="bg-white border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        {kpis.map((kpi, idx) => (
          <div
            key={kpi.label}
            className={`p-5 md:p-6 ${idx >= 2 ? 'sm:border-t xl:border-t-0 border-slate-200' : ''}`}
          >
            <p className="text-[13px] font-medium text-slate-500">{kpi.label}</p>
            <p className={`mt-2 text-[32px] font-bold tracking-tight font-display tabular-nums leading-none ${kpi.valueClass}`}>
              {kpi.value}
            </p>
            <p className="mt-2.5 text-[12.5px] text-slate-500 truncate tabular-nums" title={kpi.detail}>
              {kpi.detail}
            </p>
          </div>
        ))}
      </section>

      {/* Middle 2-column snapshot & pipeline status */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <ChartCard
          className="xl:col-span-7"
          title="Survival Rate Snapshot"
          subtitle="Actual survival percentage by gender and passenger class from the active dataset"
          controls={
            <button
              type="button"
              onClick={() => onNavigate('eda')}
              className="text-[13px] font-medium text-[#0F2D59] hover:underline whitespace-nowrap shrink-0"
            >
              Open full EDA
            </button>
          }
          footnote={
            eda.strongestSubgroup && eda.weakestSubgroup
              ? `Highest combined subgroup: ${eda.strongestSubgroup.label} (${formatPct(eda.strongestSubgroup.rate, 1)}, ${eda.strongestSubgroup.survived}/${eda.strongestSubgroup.total}). Lowest: ${eda.weakestSubgroup.label} (${formatPct(eda.weakestSubgroup.rate, 1)}, ${eda.weakestSubgroup.survived}/${eda.weakestSubgroup.total}).`
              : undefined
          }
        >
          {snapshotData.length > 0 ? (
            <div className="h-[268px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={snapshotData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#334155' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                    }}
                    formatter={(value, _name, item) => {
                      const detail = (item?.payload as { detail?: string } | undefined)?.detail ?? '';
                      return [`${Number(value ?? 0).toFixed(1)}% (${detail})`, 'Survival Rate'];
                    }}
                  />
                  <Bar dataKey="rate" radius={[4, 4, 0, 0]} maxBarSize={52} isAnimationActive={false}>
                    {snapshotData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={entry.group === 'gender' ? '#0F2D59' : '#3B6EA5'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">
              Upload a dataset with survival, gender, or passenger class columns to render this summary.
            </p>
          )}
        </ChartCard>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 md:p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-[16px] font-semibold text-slate-900">Workflow Overview</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Select any stage to review details or adjust settings
            </p>
          </div>
          <div className="divide-y divide-slate-200 flex-1">
            {pipelineRows.map((row) => (
              <button
                key={row.step}
                type="button"
                onClick={() => onNavigate(row.target)}
                className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 -mx-2 px-2 rounded transition-colors duration-150"
              >
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-slate-900 truncate">{row.step}</p>
                  <p className="text-[12.5px] text-slate-500 truncate tabular-nums mt-0.5">{row.metric}</p>
                </div>
                <span className={`text-[12.5px] font-medium whitespace-nowrap shrink-0 ${row.tone}`}>
                  {row.status}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-[12.5px]">
            <span className="text-slate-500">Want the Python Pandas version?</span>
            <button
              type="button"
              onClick={() => onNavigate('notebook')}
              className="inline-flex items-center gap-1.5 font-medium text-[#0F2D59] hover:underline whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              View Notebook
            </button>
          </div>
        </section>
      </div>

      {/* Three computed key findings preview */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">Three Major Findings</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Calculated directly from the active dataset — updates on every CSV upload
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('insights')}
            className="text-[13px] font-medium text-[#0F2D59] hover:underline whitespace-nowrap shrink-0"
          >
            Read full insights & AI summary
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 pt-2">
          {eda.findings.map((finding, idx) => (
            <div
              key={finding.id}
              className={`py-4 md:py-5 ${idx > 0 ? 'md:pl-6' : ''} ${idx < 2 ? 'md:pr-6' : ''}`}
            >
              <p className="text-[12.5px] font-medium text-slate-500 tabular-nums">
                Finding {finding.number}
              </p>
              <h3 className="mt-1 text-[14.5px] font-semibold text-slate-900 leading-snug">
                {finding.question}
              </h3>
              <p className="mt-3 text-[22px] font-bold text-[#0F2D59] font-display tabular-nums">
                {finding.comparisonMetric}
              </p>
              <p className="text-[12.5px] text-slate-500 mt-0.5">{finding.comparisonSublabel}</p>
              <p className="mt-2.5 text-[13px] text-slate-600 leading-relaxed">{finding.headlineResult}.</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

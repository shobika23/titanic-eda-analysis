import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AiNarrative, CleaningResult, EdaResults, ParsedDataset } from '../../types/eda';
import { exportProjectReportPdf } from '../../lib/pdfReport';
import { formatCurrency, formatInt, formatNum, formatPct } from '../../lib/stats';
import { SectionHeader } from '../ui/SectionHeader';

interface FinalReportProps {
  dataset: ParsedDataset;
  cleaning: CleaningResult;
  eda: EdaResults;
  narrative: AiNarrative | null;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: '6px',
  fontSize: '12px',
};

export function FinalReport({ dataset, cleaning, eda, narrative }: FinalReportProps) {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleDownloadPdf = () => {
    setExportError(null);
    setExporting(true);
    try {
      exportProjectReportPdf({ dataset, cleaning, eda, narrative });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to generate PDF report.');
    } finally {
      setExporting(false);
    }
  };

  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const ageChartData = eda.byAgeGroup.filter((a) => a.total > 0);
  const maxAgeRate = ageChartData.length > 0 ? Math.max(...ageChartData.map((a) => a.survivalRate)) : 0;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <SectionHeader
          kicker="Project Deliverable"
          title="Final Report"
          description="A complete 10-section analytical report generated directly from the active dataset. Download a text-selectable, multi-page PDF complete with structured tables and vector charts."
          actions={
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print View
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {exporting ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </>
          }
        />
      </div>

      {exportError ? (
        <div role="alert" className="no-print bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-[13px] text-[#B91C1C]">
          {exportError}
        </div>
      ) : null}

      {/* Structured publication-grade document */}
      <article className="bg-white border border-slate-200 rounded-lg overflow-hidden max-w-[1040px] print-full print:border-0">
        {/* Document masthead */}
        <header className="bg-[#0A1D37] text-white px-6 md:px-10 py-8 md:py-10">
          <p className="text-[13px] text-slate-300 font-medium">
            InternCircle · Project 01 · Final Analytical Report
          </p>
          <h2 className="mt-2 text-2xl md:text-3xl font-bold tracking-tight leading-tight">
            Exploratory Data Analysis (EDA) on Titanic
          </h2>
          <p className="mt-3 text-[13px] text-slate-300 tabular-nums">
            Source: {dataset.fileName} · {cleaning.anyStepEnabled ? 'Cleaned dataset active' : 'Raw dataset active'} ·{' '}
            {formatInt(eda.total)} records · Generated {today}
          </p>
        </header>

        {/* Key KPI band */}
        <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/60">
          {[
            { label: 'Total Passengers', value: formatInt(eda.total) },
            { label: 'Survivors', value: formatInt(eda.survivors) },
            { label: 'Non-Survivors', value: formatInt(eda.nonSurvivors) },
            { label: 'Overall Survival Rate', value: eda.withSurvival > 0 ? formatPct(eda.survivalRate, 1) : '—' },
          ].map((k) => (
            <div key={k.label} className="px-6 py-4">
              <p className="text-[12px] text-slate-500">{k.label}</p>
              <p className="mt-1 text-[22px] font-bold text-[#0F2D59] font-display tabular-nums">{k.value}</p>
            </div>
          ))}
        </div>

        <div className="px-6 md:px-10 py-8 space-y-9 text-[14.5px] text-slate-700 leading-relaxed">
          {/* 1. Introduction */}
          <section className="space-y-2.5 print-break-avoid">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              1. Project Introduction
            </h3>
            <p className="max-w-3xl">
              Exploratory Data Analysis (EDA) is the essential first stage of any data science workflow.
              This project applies a structured EDA pipeline to the historical Titanic passenger dataset
              in alignment with the InternCircle Project 01 learner guide. Before drawing conclusions or
              preparing features for modeling, the raw dataset is inspected for structure, missing values,
              duplicates, and inconsistent data types, then cleaned using principled domain-aware rules.
            </p>
          </section>

          {/* 2. Objective */}
          <section className="space-y-2.5 print-break-avoid">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              2. Objective
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 max-w-3xl">
              <li>Load and inspect the Titanic dataset structure, data types, and descriptive statistics.</li>
              <li>Quantify missing values and duplicate records across every column without removing rows blindly.</li>
              <li>Clean missing age values by grouped (Pclass, Sex) median, embarkation port by mode, and drop the excessively sparse Deck column.</li>
              <li>Measure and visualize survival patterns by gender, passenger class, age group, family size, embarkation port, and fare/age distributions.</li>
              <li>Deliver three quantitative, evidence-backed findings alongside a downloadable PDF report and an executable Python Pandas notebook.</li>
            </ul>
          </section>

          {/* 3. Dataset Description */}
          <section className="space-y-3">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              3. Dataset Description
            </h3>
            <p className="max-w-3xl">
              The loaded file <strong className="text-slate-900">{dataset.fileName}</strong> contains{' '}
              <span className="font-mono tabular-nums">{formatInt(cleaning.before.rows)}</span> raw passenger
              rows and <span className="font-mono tabular-nums">{cleaning.before.cols}</span> columns (
              <span className="font-mono tabular-nums">{formatInt(cleaning.before.totalCells)}</span> cells).
              The table below lists each raw column, its inferred type, and its missing-value footprint.
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-[12.5px] text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <tr>
                    <th className="px-4 py-2">Column</th>
                    <th className="px-4 py-2">Raw Type</th>
                    <th className="px-4 py-2 text-right">Non-Null</th>
                    <th className="px-4 py-2 text-right">Missing</th>
                    <th className="px-4 py-2 text-right">Missing %</th>
                    <th className="px-4 py-2 text-right">Unique</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {cleaning.before.columns.map((c) => (
                    <tr key={c.name}>
                      <td className="px-4 py-1.5 text-slate-900 font-medium">{c.name}</td>
                      <td className="px-4 py-1.5 text-[#0F2D59]">{c.dtype}</td>
                      <td className="px-4 py-1.5 text-right">{formatInt(c.nonNull)}</td>
                      <td className="px-4 py-1.5 text-right">{formatInt(c.missing)}</td>
                      <td className="px-4 py-1.5 text-right">{formatPct(c.missingPct, 1)}</td>
                      <td className="px-4 py-1.5 text-right">{formatInt(c.unique)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Tools and Technologies */}
          <section className="space-y-2.5 print-break-avoid">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              4. Tools and Technologies
            </h3>
            <p className="max-w-3xl">
              <strong>Interactive Web Application:</strong> React, TypeScript, Tailwind CSS, Recharts,
              PapaParse (CSV parsing), and jsPDF with AutoTable (PDF generation). All interactive dashboard
              calculations execute in browser-side JavaScript using Pandas-equivalent statistical logic
              (sample standard deviation with <code className="text-[12.5px]">ddof=1</code> and
              linear-interpolation quartiles). Optional narrative generation uses an Express API route calling
              the Gemini API (<code className="text-[12.5px]">gemini-4-hydrogen</code>) strictly on aggregated
              summary figures.
            </p>
            <p className="max-w-3xl">
              <strong>Python Data Science Workflow:</strong> Because Pandas is not installed in the live web
              container runtime, JavaScript execution is transparently labeled rather than represented as Pandas
              execution. A complete, standalone Jupyter Notebook (<code className="text-[12.5px]">.ipynb</code>)
              using Python 3, Pandas, NumPy, Matplotlib, and Seaborn is included for direct local or Google Colab
              reproduction.
            </p>
          </section>

          {/* 5. Data Inspection */}
          <section className="space-y-3">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              5. Data Inspection
            </h3>
            <p className="max-w-3xl">
              Initial inspection evaluates raw shape{' '}
              <code className="text-[12.5px]">({cleaning.before.rows}, {cleaning.before.cols})</code>, total
              missing cells ({formatInt(cleaning.before.totalMissingCells)}), and exact full-row duplicates (
              {formatInt(cleaning.before.duplicateCount)} rows, {formatPct(cleaning.before.duplicatePct, 1)}).
              Numeric summary statistics below mirror <code className="text-[12.5px]">df.describe()</code> on
              the raw dataset.
            </p>
            {cleaning.before.numericDescribe.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-[12px] text-left border-collapse font-mono tabular-nums whitespace-nowrap">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3.5 py-2">column</th>
                      <th className="px-3.5 py-2 text-right">count</th>
                      <th className="px-3.5 py-2 text-right">mean</th>
                      <th className="px-3.5 py-2 text-right">std</th>
                      <th className="px-3.5 py-2 text-right">min</th>
                      <th className="px-3.5 py-2 text-right">25%</th>
                      <th className="px-3.5 py-2 text-right">50%</th>
                      <th className="px-3.5 py-2 text-right">75%</th>
                      <th className="px-3.5 py-2 text-right">max</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cleaning.before.numericDescribe.map((d) => (
                      <tr key={d.column}>
                        <td className="px-3.5 py-1.5 font-medium text-slate-900">{d.column}</td>
                        <td className="px-3.5 py-1.5 text-right">{formatInt(d.count)}</td>
                        <td className="px-3.5 py-1.5 text-right">{formatNum(d.mean, 2)}</td>
                        <td className="px-3.5 py-1.5 text-right">{formatNum(d.std, 2)}</td>
                        <td className="px-3.5 py-1.5 text-right">{formatNum(d.min, 2)}</td>
                        <td className="px-3.5 py-1.5 text-right">{formatNum(d.q25, 2)}</td>
                        <td className="px-3.5 py-1.5 text-right text-[#0F2D59] font-medium">{formatNum(d.q50, 2)}</td>
                        <td className="px-3.5 py-1.5 text-right">{formatNum(d.q75, 2)}</td>
                        <td className="px-3.5 py-1.5 text-right">{formatNum(d.max, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>

          {/* 6. Data Cleaning Methods */}
          <section className="space-y-3 print-break-avoid">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              6. Data Cleaning Methods
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-[13px] text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <tr>
                    <th className="px-4 py-2">Metric</th>
                    <th className="px-4 py-2 text-right">Before Cleaning</th>
                    <th className="px-4 py-2 text-right">After Cleaning</th>
                    <th className="px-4 py-2 text-right">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  <tr>
                    <td className="px-4 py-2 font-sans font-medium text-slate-900">Rows</td>
                    <td className="px-4 py-2 text-right">{formatInt(cleaning.before.rows)}</td>
                    <td className="px-4 py-2 text-right text-[#0F2D59] font-medium">{formatInt(cleaning.after.rows)}</td>
                    <td className="px-4 py-2 text-right">{cleaning.after.rows - cleaning.before.rows}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-sans font-medium text-slate-900">Columns</td>
                    <td className="px-4 py-2 text-right">{formatInt(cleaning.before.cols)}</td>
                    <td className="px-4 py-2 text-right text-[#0F2D59] font-medium">{formatInt(cleaning.after.cols)}</td>
                    <td className="px-4 py-2 text-right">{cleaning.after.cols - cleaning.before.cols}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-sans font-medium text-slate-900">Missing Cells</td>
                    <td className="px-4 py-2 text-right">{formatInt(cleaning.before.totalMissingCells)}</td>
                    <td className="px-4 py-2 text-right text-[#0F2D59] font-medium">{formatInt(cleaning.after.totalMissingCells)}</td>
                    <td className="px-4 py-2 text-right">{cleaning.after.totalMissingCells - cleaning.before.totalMissingCells}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-sans font-medium text-slate-900">Completeness</td>
                    <td className="px-4 py-2 text-right">{formatPct(cleaning.before.completenessPct, 2)}</td>
                    <td className="px-4 py-2 text-right text-[#0F2D59] font-medium">{formatPct(cleaning.after.completenessPct, 2)}</td>
                    <td className="px-4 py-2 text-right">
                      {(cleaning.after.completenessPct - cleaning.before.completenessPct) >= 0 ? '+' : ''}
                      {(cleaning.after.completenessPct - cleaning.before.completenessPct).toFixed(2)} pp
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-[14px] max-w-3xl">
              {cleaning.ageColumn ? (
                <li>
                  <strong>Age Imputation:</strong> Filled {formatInt(cleaning.ageFilledTotal)} missing values in{' '}
                  <code className="text-[12.5px]">{cleaning.ageColumn}</code> using the median of passengers
                  sharing the same <code className="text-[12.5px]">pclass</code> and{' '}
                  <code className="text-[12.5px]">sex</code> (preserving class-level age structure while resisting outliers).
                </li>
              ) : null}
              {cleaning.embarkedColumn ? (
                <li>
                  <strong>Embarkation Imputation:</strong> Filled {formatInt(cleaning.embarkedFilledTotal)} missing
                  values using the dataset mode (<code className="text-[12.5px]">{cleaning.embarkedMode ?? '—'}</code>).
                </li>
              ) : null}
              {cleaning.droppedColumn ? (
                <li>
                  <strong>Sparse Column Removal:</strong> {cleaning.droppedReason}
                </li>
              ) : null}
              <li>
                <strong>Duplicate Inspection:</strong> Detected {formatInt(cleaning.duplicatesFound)} exact duplicate
                rows.{' '}
                {cleaning.duplicatesRemoved > 0
                  ? `Explicitly removed ${formatInt(cleaning.duplicatesRemoved)} rows per user selection.`
                  : 'Retained without blind deletion so distinct passengers without unique IDs are not lost.'}
              </li>
              <li>
                <strong>Data Types:</strong> Applied {formatInt(cleaning.dtypeChanges.length)} type standardization
                conversion{cleaning.dtypeChanges.length === 1 ? '' : 's'} (numeric parsing and categorical casting).
              </li>
            </ul>
          </section>

          {/* 7. Exploratory Data Analysis */}
          <section className="space-y-3">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              7. Exploratory Data Analysis
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-[13px] text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                  <tr>
                    <th className="px-4 py-2">Dimension</th>
                    <th className="px-4 py-2">Category</th>
                    <th className="px-4 py-2 text-right">Passengers</th>
                    <th className="px-4 py-2 text-right">Survived</th>
                    <th className="px-4 py-2 text-right">Non-Survived</th>
                    <th className="px-4 py-2 text-right">Survival Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {[
                    ...eda.byGender.map((g) => ({ ...g, dim: 'Gender' })),
                    ...eda.byClass.map((c) => ({ ...c, dim: 'Class' })),
                    ...eda.byAgeGroup.filter((a) => a.total > 0).map((a) => ({ ...a, dim: 'Age Group', label: `${a.label} (${a.rangeLabel})` })),
                    ...eda.byEmbarked.map((e) => ({ ...e, dim: 'Port' })),
                  ].map((row) => (
                    <tr key={`${row.dim}-${row.label}`}>
                      <td className="px-4 py-1.5 font-sans text-slate-500">{row.dim}</td>
                      <td className="px-4 py-1.5 font-sans font-medium text-slate-900">{row.label}</td>
                      <td className="px-4 py-1.5 text-right">{formatInt(row.total)}</td>
                      <td className="px-4 py-1.5 text-right">{formatInt(row.survived)}</td>
                      <td className="px-4 py-1.5 text-right text-slate-500">{formatInt(row.nonSurvived)}</td>
                      <td className="px-4 py-1.5 text-right font-semibold text-[#0F2D59]">{formatPct(row.survivalRate, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[13.5px] text-slate-600 max-w-3xl">
              <strong>Continuous distributions:</strong> Age (n={formatInt(eda.ageStats.count)}) averages{' '}
              {formatNum(eda.ageStats.mean, 1)} years (median {formatNum(eda.ageStats.median, 1)}). Ticket fare
              (n={formatInt(eda.fareStats.count)}) is strongly right-skewed: mean {formatCurrency(eda.fareStats.mean)}{' '}
              vs. median {formatCurrency(eda.fareStats.median)} (IQR {formatCurrency(eda.fareStats.q25)}–
              {formatCurrency(eda.fareStats.q75)}, max {formatCurrency(eda.fareStats.max)}).
            </p>
          </section>

          {/* 8. Visualizations */}
          <section className="space-y-4">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              8. Visualizations
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {eda.byGender.length > 0 ? (
                <div className="border border-slate-200 rounded-md p-4 print-break-avoid">
                  <p className="text-[13.5px] font-semibold text-slate-900 mb-3">Survival Rate by Gender (%)</p>
                  <div className="h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={eda.byGender} margin={{ top: 18, right: 12, left: -16, bottom: 2 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11.5 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `${v}%`} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${Number(v ?? 0).toFixed(1)}%`, 'Rate']} />
                        <Bar dataKey="survivalRate" radius={[3, 3, 0, 0]} maxBarSize={56} isAnimationActive={false}>
                          {eda.byGender.map((g, i) => (
                            <Cell key={g.key} fill={i === 0 ? '#0F2D59' : '#64748B'} />
                          ))}
                          <LabelList dataKey="survivalRate" position="top" formatter={(v) => `${Number(v ?? 0).toFixed(1)}%`} style={{ fontSize: 11, fontWeight: 600 }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : null}

              {eda.byClass.length > 0 ? (
                <div className="border border-slate-200 rounded-md p-4 print-break-avoid">
                  <p className="text-[13.5px] font-semibold text-slate-900 mb-3">Survival Rate by Passenger Class (%)</p>
                  <div className="h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={eda.byClass} margin={{ top: 18, right: 12, left: -16, bottom: 2 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11.5 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `${v}%`} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${Number(v ?? 0).toFixed(1)}%`, 'Rate']} />
                        <Bar dataKey="survivalRate" radius={[3, 3, 0, 0]} maxBarSize={52} isAnimationActive={false}>
                          {eda.byClass.map((c, i) => (
                            <Cell key={c.key} fill={i === 0 ? '#0F2D59' : i === 1 ? '#3B6EA5' : '#94A3B8'} />
                          ))}
                          <LabelList dataKey="survivalRate" position="top" formatter={(v) => `${Number(v ?? 0).toFixed(1)}%`} style={{ fontSize: 11, fontWeight: 600 }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : null}

              {ageChartData.length > 0 ? (
                <div className="border border-slate-200 rounded-md p-4 print-break-avoid">
                  <p className="text-[13.5px] font-semibold text-slate-900 mb-3">Survival Rate by Age Group (%)</p>
                  <div className="h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={ageChartData} margin={{ top: 18, right: 12, left: -16, bottom: 2 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 10.5 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `${v}%`} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${Number(v ?? 0).toFixed(1)}%`, 'Rate']} />
                        <Bar dataKey="survivalRate" radius={[3, 3, 0, 0]} maxBarSize={42} isAnimationActive={false}>
                          {ageChartData.map((a) => (
                            <Cell key={a.key} fill={a.survivalRate === maxAgeRate ? '#0F2D59' : '#3B6EA5'} />
                          ))}
                          <LabelList dataKey="survivalRate" position="top" formatter={(v) => `${Number(v ?? 0).toFixed(0)}%`} style={{ fontSize: 10.5, fontWeight: 600 }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : null}

              {eda.byEmbarked.length > 0 ? (
                <div className="border border-slate-200 rounded-md p-4 print-break-avoid">
                  <p className="text-[13.5px] font-semibold text-slate-900 mb-3">Survival Rate by Embarkation Port (%)</p>
                  <div className="h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={eda.byEmbarked} margin={{ top: 18, right: 12, left: -16, bottom: 2 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 10.5 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `${v}%`} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${Number(v ?? 0).toFixed(1)}%`, 'Rate']} />
                        <Bar dataKey="survivalRate" radius={[3, 3, 0, 0]} maxBarSize={48} isAnimationActive={false}>
                          {eda.byEmbarked.map((e, i) => (
                            <Cell key={e.key} fill={i === 0 ? '#0F2D59' : i === 1 ? '#3B6EA5' : '#64748B'} />
                          ))}
                          <LabelList dataKey="survivalRate" position="top" formatter={(v) => `${Number(v ?? 0).toFixed(1)}%`} style={{ fontSize: 11, fontWeight: 600 }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {/* 9. Three Major Findings */}
          <section className="space-y-4">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              9. Three Major Findings
            </h3>
            <div className="divide-y divide-slate-200">
              {eda.findings.map((f) => (
                <div key={f.id} className="py-4 first:pt-0 space-y-1.5 print-break-avoid">
                  <h4 className="text-[15px] font-semibold text-slate-900">
                    {f.number}. {f.question}
                  </h4>
                  <p className="text-[14px] font-semibold text-[#0F2D59]">
                    {f.headlineResult} ({f.comparisonMetric} — {f.comparisonSublabel})
                  </p>
                  <p className="text-[14px] text-slate-600 max-w-3xl">{f.explanation}</p>
                </div>
              ))}
            </div>

            {narrative ? (
              <div className="mt-4 pt-4 border-t border-slate-200 bg-slate-50/70 rounded-md p-5 space-y-2 print-break-avoid">
                <p className="text-[12.5px] font-semibold text-[#0F2D59]">
                  Optional AI-Assisted Narrative Summary ({narrative.model})
                </p>
                <p className="text-[13.5px] text-slate-700 leading-relaxed">{narrative.executiveSummary}</p>
                <p className="text-[12.5px] text-slate-500">{narrative.methodologyNote}</p>
              </div>
            ) : null}
          </section>

          {/* 10. Conclusion */}
          <section className="space-y-2.5 print-break-avoid">
            <h3 className="text-[18px] font-bold text-[#0A1D37] pb-2 border-b border-slate-200">
              10. Conclusion
            </h3>
            <p className="max-w-3xl">
              Across {formatInt(eda.withSurvival)} passengers with recorded outcomes in{' '}
              <strong className="text-slate-900">{dataset.fileName}</strong>, {formatInt(eda.survivors)} survived (
              {formatPct(eda.survivalRate, 1)}) and {formatInt(eda.nonSurvivors)} did not (
              {formatPct(eda.nonSurvivalRate, 1)}). Structured cleaning addressed sparse and missing entries
              without sacrificing whole passenger records.
              {eda.strongestSubgroup && eda.weakestSubgroup
                ? ` Examining gender and class together reveals the starkest divergence: ${eda.strongestSubgroup.label} passengers survived at ${formatPct(eda.strongestSubgroup.rate, 1)} (${eda.strongestSubgroup.survived}/${eda.strongestSubgroup.total}), compared with ${eda.weakestSubgroup.label} passengers at ${formatPct(eda.weakestSubgroup.rate, 1)} (${eda.weakestSubgroup.survived}/${eda.weakestSubgroup.total}).`
                : ''}{' '}
              These findings summarize observed historical patterns and provide a clean, documented foundation
              for any downstream classification model.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}

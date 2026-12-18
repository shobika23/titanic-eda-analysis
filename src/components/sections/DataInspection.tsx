import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { CleaningResult, ParsedDataset } from '../../types/eda';
import { formatInt, formatNum, formatPct, isMissing } from '../../lib/stats';
import { CodeBlock } from '../ui/CodeBlock';
import { SectionHeader } from '../ui/SectionHeader';

interface DataInspectionProps {
  dataset: ParsedDataset;
  cleaning: CleaningResult;
}

export function DataInspection({ dataset, cleaning }: DataInspectionProps) {
  const [sourceMode, setSourceMode] = useState<'raw' | 'cleaned'>('raw');
  const [headCount, setHeadCount] = useState<5 | 10 | 15>(5);
  const [describeTab, setDescribeTab] = useState<'numeric' | 'categorical'>('numeric');
  const [showDuplicateRows, setShowDuplicateRows] = useState(false);

  const usingCleaned = sourceMode === 'cleaned' && cleaning.anyStepEnabled;
  const inspection = usingCleaned ? cleaning.after : cleaning.before;
  const headers = usingCleaned ? cleaning.headers : dataset.headers;
  const rows = usingCleaned ? cleaning.rows : dataset.rows;
  const dfVar = usingCleaned ? 'df_clean' : 'df';

  const headRows = rows.slice(0, headCount);
  const missingChartData = inspection.missingSummary
    .filter((m) => m.missing > 0)
    .map((m) => ({
      column: m.column,
      missing: m.missing,
      missingPct: Number(m.missingPct.toFixed(1)),
    }));

  const dtypeSummaryLine = Object.entries(inspection.dtypeCounts)
    .filter(([, count]) => count > 0)
    .map(([dtype, count]) => `${dtype}(${count})`)
    .join(', ');

  return (
    <div className="space-y-6">
      <SectionHeader
        kicker="Pandas-Equivalent Diagnostics"
        title="Data Inspection"
        description="Examine dataset dimensions, column data types, summary statistics, missing values, and duplicate records. Values below are calculated live in JavaScript to mirror Pandas behavior (including ddof=1 standard deviation and linear-interpolation quartiles); run the downloadable notebook for native Python Pandas execution."
        actions={
          cleaning.anyStepEnabled ? (
            <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-md">
              <button
                type="button"
                onClick={() => setSourceMode('raw')}
                className={`px-3.5 py-1.5 text-[13px] font-medium rounded transition-colors whitespace-nowrap ${
                  !usingCleaned ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Raw Dataset
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('cleaned')}
                className={`px-3.5 py-1.5 text-[13px] font-medium rounded transition-colors whitespace-nowrap ${
                  usingCleaned ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cleaned Dataset
              </button>
            </div>
          ) : null
        }
      />

      {/* 1. df.shape */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">01. Dataset Dimensions — df.shape</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Returns the number of rows (records) and columns (features)
            </p>
          </div>
          <span className="font-mono text-[15px] font-medium text-[#0F2D59] tabular-nums">
            ({inspection.rows}, {inspection.cols})
          </span>
        </div>

        <CodeBlock compact code={`${dfVar}.shape`} />

        <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 divide-x divide-slate-200 border border-slate-200 rounded-md bg-slate-50/50">
          <div className="p-4">
            <p className="text-[12px] text-slate-500">Rows</p>
            <p className="mt-1 text-[20px] font-bold text-slate-900 font-display tabular-nums">
              {formatInt(inspection.rows)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[12px] text-slate-500">Columns</p>
            <p className="mt-1 text-[20px] font-bold text-slate-900 font-display tabular-nums">
              {formatInt(inspection.cols)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[12px] text-slate-500">Total Cells</p>
            <p className="mt-1 text-[20px] font-bold text-slate-900 font-display tabular-nums">
              {formatInt(inspection.totalCells)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[12px] text-slate-500">Completeness</p>
            <p className="mt-1 text-[20px] font-bold text-[#0D7A5F] font-display tabular-nums">
              {formatPct(inspection.completenessPct, 2)}
            </p>
          </div>
        </div>
      </section>

      {/* 2. df.head() */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">02. First Records — df.head({headCount})</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Quick visual check of headers, formatting, and sample entries
            </p>
          </div>
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-md self-start sm:self-auto">
            {([5, 10, 15] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setHeadCount(n)}
                className={`px-3 py-1 text-[12.5px] font-medium rounded tabular-nums transition-colors ${
                  headCount === n ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {n} rows
              </button>
            ))}
          </div>
        </div>

        <CodeBlock compact code={`${dfVar}.head(${headCount === 5 ? '' : headCount})`} />

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-[12.5px] text-left border-collapse whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5 text-right text-slate-400 w-10">#</th>
                {headers.map((h) => (
                  <th key={h} className="px-3.5 py-2.5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {headRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="px-3.5 py-2 text-right font-mono text-[11.5px] text-slate-400 tabular-nums">{idx}</td>
                  {headers.map((h) => {
                    const v = row[h];
                    const missing = isMissing(v);
                    return (
                      <td
                        key={h}
                        className={`px-3.5 py-2 max-w-[220px] truncate ${
                          missing
                            ? 'italic text-slate-400 font-mono text-[11.5px]'
                            : typeof v === 'number'
                              ? 'text-right font-mono tabular-nums text-slate-800'
                              : 'text-slate-800'
                        }`}
                      >
                        {missing ? 'NaN' : String(v)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. df.info() */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div>
          <h2 className="text-[16px] font-semibold text-slate-900">03. Schema & Non-Null Counts — df.info()</h2>
          <p className="text-[13px] text-slate-500 mt-0.5 tabular-nums">
            RangeIndex: {formatInt(inspection.rows)} entries, 0 to {Math.max(0, inspection.rows - 1)} · Data columns:{' '}
            {inspection.cols} · Est. memory: ~{formatNum(inspection.estimatedMemoryKb, 1)} KB
          </p>
        </div>

        <CodeBlock compact code={`${dfVar}.info()`} />

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-[13px] text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[12px] text-slate-600">
              <tr>
                <th className="px-4 py-2.5 w-12 text-right">#</th>
                <th className="px-4 py-2.5">Column</th>
                <th className="px-4 py-2.5 text-right">Non-Null Count</th>
                <th className="px-4 py-2.5">Dtype</th>
                <th className="px-4 py-2.5 text-right">Unique Values</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inspection.columns.map((col) => (
                <tr key={col.name} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2 text-right font-mono text-[12px] text-slate-400 tabular-nums">{col.index}</td>
                  <td className="px-4 py-2 font-mono text-[12.5px] font-medium text-slate-900">{col.name}</td>
                  <td className="px-4 py-2 text-right font-mono text-[12.5px] tabular-nums text-slate-700">
                    {formatInt(col.nonNull)} non-null
                  </td>
                  <td className="px-4 py-2 font-mono text-[12px] text-[#0F2D59]">{col.dtype}</td>
                  <td className="px-4 py-2 text-right font-mono text-[12.5px] tabular-nums text-slate-600">
                    {formatInt(col.unique)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[12.5px] font-mono text-slate-500">dtypes: {dtypeSummaryLine || 'none'}</p>
      </section>

      {/* 4. df.describe() */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">04. Descriptive Statistics — df.describe()</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Central tendency, spread (sample std, ddof=1), and quartiles across columns
            </p>
          </div>
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-md self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setDescribeTab('numeric')}
              className={`px-3 py-1 text-[12.5px] font-medium rounded transition-colors whitespace-nowrap ${
                describeTab === 'numeric' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Numeric ({inspection.numericDescribe.length})
            </button>
            <button
              type="button"
              onClick={() => setDescribeTab('categorical')}
              className={`px-3 py-1 text-[12.5px] font-medium rounded transition-colors whitespace-nowrap ${
                describeTab === 'categorical' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Categorical / Bool ({inspection.objectDescribe.length})
            </button>
          </div>
        </div>

        <CodeBlock
          compact
          code={
            describeTab === 'numeric'
              ? `${dfVar}.describe()`
              : `${dfVar}.describe(include=["object", "category", "bool"])`
          }
        />

        {describeTab === 'numeric' ? (
          inspection.numericDescribe.length > 0 ? (
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-[12.5px] text-left border-collapse font-mono tabular-nums whitespace-nowrap">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">column</th>
                    <th className="px-4 py-2.5 text-right">count</th>
                    <th className="px-4 py-2.5 text-right">mean</th>
                    <th className="px-4 py-2.5 text-right">std</th>
                    <th className="px-4 py-2.5 text-right">min</th>
                    <th className="px-4 py-2.5 text-right">25%</th>
                    <th className="px-4 py-2.5 text-right">50%</th>
                    <th className="px-4 py-2.5 text-right">75%</th>
                    <th className="px-4 py-2.5 text-right">max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {inspection.numericDescribe.map((d) => (
                    <tr key={d.column} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{d.column}</td>
                      <td className="px-4 py-2.5 text-right">{formatInt(d.count)}</td>
                      <td className="px-4 py-2.5 text-right">{formatNum(d.mean, 3)}</td>
                      <td className="px-4 py-2.5 text-right">{formatNum(d.std, 3)}</td>
                      <td className="px-4 py-2.5 text-right">{formatNum(d.min, 2)}</td>
                      <td className="px-4 py-2.5 text-right">{formatNum(d.q25, 2)}</td>
                      <td className="px-4 py-2.5 text-right font-medium text-[#0F2D59]">{formatNum(d.q50, 2)}</td>
                      <td className="px-4 py-2.5 text-right">{formatNum(d.q75, 2)}</td>
                      <td className="px-4 py-2.5 text-right">{formatNum(d.max, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No numeric columns detected.</p>
          )
        ) : inspection.objectDescribe.length > 0 ? (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-[12.5px] text-left border-collapse font-mono tabular-nums whitespace-nowrap">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">column</th>
                  <th className="px-4 py-2.5 text-right">count</th>
                  <th className="px-4 py-2.5 text-right">unique</th>
                  <th className="px-4 py-2.5">top (mode)</th>
                  <th className="px-4 py-2.5 text-right">freq</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {inspection.objectDescribe.map((d) => (
                  <tr key={d.column} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{d.column}</td>
                    <td className="px-4 py-2.5 text-right">{formatInt(d.count)}</td>
                    <td className="px-4 py-2.5 text-right">{formatInt(d.unique)}</td>
                    <td className="px-4 py-2.5 max-w-[260px] truncate text-[#0F2D59]">{d.top}</td>
                    <td className="px-4 py-2.5 text-right">{formatInt(d.freq)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">No categorical or boolean columns detected.</p>
        )}
      </section>

      {/* 5. df.isna().sum() */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">05. Missing Values — df.isna().sum()</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Sorted count and percentage of missing values across every column
            </p>
          </div>
          <span
            className={`font-mono text-[13.5px] font-medium tabular-nums ${
              inspection.totalMissingCells === 0 ? 'text-[#0D7A5F]' : 'text-[#B45309]'
            }`}
          >
            Total missing: {formatInt(inspection.totalMissingCells)} cells
          </span>
        </div>

        <CodeBlock compact code={`${dfVar}.isna().sum().sort_values(ascending=False)`} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-[13px] text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <tr>
                  <th className="px-4 py-2.5">Column</th>
                  <th className="px-4 py-2.5 text-right">Missing</th>
                  <th className="px-4 py-2.5 text-right">Missing %</th>
                  <th className="px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inspection.missingSummary.map((item) => (
                  <tr key={item.column} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-mono text-[12.5px] text-slate-900">{item.column}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                      {formatInt(item.missing)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-700">
                      {formatPct(item.missingPct, 1)}
                    </td>
                    <td
                      className={`px-4 py-2 text-right text-[12px] font-medium ${
                        item.missing === 0
                          ? 'text-[#0D7A5F]'
                          : item.missingPct >= 50
                            ? 'text-[#B91C1C]'
                            : 'text-[#B45309]'
                      }`}
                    >
                      {item.missing === 0 ? 'Complete' : item.missingPct >= 50 ? 'Drop candidate' : 'Impute'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-6 border border-slate-200 rounded-md p-4">
            <p className="text-[13px] font-semibold text-slate-900 mb-3">Columns with Missing Values (%)</p>
            {missingChartData.length > 0 ? (
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={missingChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tickFormatter={(v: number) => `${v}%`}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="column"
                      width={96}
                      tick={{ fontSize: 12, fill: '#0F172A' }}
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
                        const cnt = (item?.payload as { missing?: number } | undefined)?.missing ?? 0;
                        return [`${Number(value ?? 0).toFixed(1)}% (${formatInt(cnt)} rows)`, 'Missing'];
                      }}
                    />
                    <Bar dataKey="missingPct" fill="#0F2D59" radius={[0, 4, 4, 0]} maxBarSize={26} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-[13.5px] text-[#0D7A5F] py-12 text-center font-medium">
                Zero missing values remain in this view.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 6. df.duplicated().sum() */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">
              06. Duplicate Records — df.duplicated().sum()
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Counts exact duplicate rows across all columns (matching Pandas keep=&apos;first&apos;)
            </p>
          </div>
          <span
            className={`font-mono text-[14px] font-medium tabular-nums ${
              inspection.duplicateCount === 0 ? 'text-[#0D7A5F]' : 'text-[#B45309]'
            }`}
          >
            {formatInt(inspection.duplicateCount)} rows ({formatPct(inspection.duplicatePct, 1)})
          </span>
        </div>

        <CodeBlock compact code={`${dfVar}.duplicated().sum()`} />

        <p className="text-[13.5px] text-slate-600 leading-relaxed">
          {inspection.duplicateCount > 0
            ? `Found ${formatInt(inspection.duplicateCount)} repeated row${inspection.duplicateCount === 1 ? '' : 's'}. When a dataset omits unique identifiers such as PassengerId, Name, or Ticket (as in the Seaborn Titanic dataset), two genuinely different passengers traveling in the same class and fare bracket can appear identical — so duplicates are reviewed rather than dropped blindly.`
            : 'No exact full-row duplicates were detected in the current view.'}
        </p>

        {inspection.duplicateCount > 0 ? (
          <div>
            <button
              type="button"
              onClick={() => setShowDuplicateRows((v) => !v)}
              className="px-3.5 py-2 text-[13px] font-medium text-[#0F2D59] border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
            >
              {showDuplicateRows
                ? 'Hide duplicate sample'
                : `Inspect first ${Math.min(10, inspection.duplicateCount)} duplicate rows`}
            </button>

            {showDuplicateRows ? (
              <div className="mt-3 overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-[12px] text-left border-collapse whitespace-nowrap">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-600">
                    <tr>
                      <th className="px-3 py-2 text-right">row idx</th>
                      {headers.map((h) => (
                        <th key={h} className="px-3 py-2">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inspection.duplicateIndices.slice(0, 10).map((rowIdx) => (
                      <tr key={rowIdx} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 text-right font-mono text-slate-500 tabular-nums">{rowIdx}</td>
                        {headers.map((h) => {
                          const v = rows[rowIdx]?.[h];
                          return (
                            <td key={h} className={`px-3 py-2 ${isMissing(v) ? 'italic text-slate-400' : 'text-slate-800'}`}>
                              {isMissing(v) ? 'NaN' : String(v)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}

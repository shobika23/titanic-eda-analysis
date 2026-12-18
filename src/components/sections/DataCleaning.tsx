import { Download, RotateCcw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEFAULT_CLEANING_CONFIG,
  RAW_CLEANING_CONFIG,
  type CleaningConfig,
  type CleaningResult,
} from '../../types/eda';
import { formatInt, formatNum, formatPct } from '../../lib/stats';
import { CodeBlock } from '../ui/CodeBlock';
import { SectionHeader } from '../ui/SectionHeader';

interface DataCleaningProps {
  cleaning: CleaningResult;
  config: CleaningConfig;
  onChangeConfig: (next: CleaningConfig) => void;
  onDownloadCleanedCsv: () => void;
}

export function DataCleaning({
  cleaning,
  config,
  onChangeConfig,
  onDownloadCleanedCsv,
}: DataCleaningProps) {
  const toggle = (key: keyof CleaningConfig) => {
    onChangeConfig({ ...config, [key]: !config[key] });
  };

  const ageBefore = cleaning.ageColumn
    ? cleaning.before.numericDescribe.find((d) => d.column === cleaning.ageColumn)
    : undefined;
  const ageAfter = cleaning.ageColumn
    ? cleaning.after.numericDescribe.find((d) => d.column === cleaning.ageColumn)
    : undefined;

  const missingComparisonData = cleaning.before.missingSummary
    .filter((m) => m.missing > 0)
    .map((m) => {
      const afterItem = cleaning.after.missingSummary.find((a) => a.column === m.column);
      return {
        column: m.column,
        before: m.missing,
        after: afterItem ? afterItem.missing : 0,
        dropped: cleaning.droppedColumn === m.column,
      };
    });

  const beforeAfterRows = [
    {
      label: 'Rows (passenger records)',
      before: formatInt(cleaning.before.rows),
      after: formatInt(cleaning.after.rows),
      delta: cleaning.after.rows - cleaning.before.rows === 0 ? '0 (no rows lost)' : `${cleaning.after.rows - cleaning.before.rows}`,
    },
    {
      label: 'Columns',
      before: formatInt(cleaning.before.cols),
      after: formatInt(cleaning.after.cols),
      delta:
        cleaning.after.cols - cleaning.before.cols === 0
          ? '0'
          : `${cleaning.after.cols - cleaning.before.cols} (${cleaning.droppedColumn})`,
    },
    {
      label: 'Total Missing Cells',
      before: formatInt(cleaning.before.totalMissingCells),
      after: formatInt(cleaning.after.totalMissingCells),
      delta: `${cleaning.after.totalMissingCells - cleaning.before.totalMissingCells}`,
    },
    {
      label: 'Cell Completeness',
      before: formatPct(cleaning.before.completenessPct, 2),
      after: formatPct(cleaning.after.completenessPct, 2),
      delta: `${cleaning.after.completenessPct - cleaning.before.completenessPct >= 0 ? '+' : ''}${(cleaning.after.completenessPct - cleaning.before.completenessPct).toFixed(2)} pp`,
    },
    {
      label: 'Duplicate Rows',
      before: formatInt(cleaning.before.duplicateCount),
      after: formatInt(cleaning.after.duplicateCount),
      delta: cleaning.duplicatesRemoved > 0 ? `−${formatInt(cleaning.duplicatesRemoved)}` : 'Retained',
    },
    ...(ageBefore && ageAfter
      ? [
          {
            label: `Mean ${cleaning.ageColumn}`,
            before: formatNum(ageBefore.mean, 2),
            after: formatNum(ageAfter.mean, 2),
            delta: `${ageAfter.mean - ageBefore.mean >= 0 ? '+' : ''}${formatNum(ageAfter.mean - ageBefore.mean, 2)}`,
          },
          {
            label: `Median ${cleaning.ageColumn}`,
            before: formatNum(ageBefore.q50, 2),
            after: formatNum(ageAfter.q50, 2),
            delta: `${ageAfter.q50 - ageBefore.q50 >= 0 ? '+' : ''}${formatNum(ageAfter.q50 - ageBefore.q50, 2)}`,
          },
          {
            label: `Std Dev ${cleaning.ageColumn}`,
            before: formatNum(ageBefore.std, 2),
            after: formatNum(ageAfter.std, 2),
            delta: `${ageAfter.std - ageBefore.std >= 0 ? '+' : ''}${formatNum(ageAfter.std - ageBefore.std, 2)}`,
          },
        ]
      : []),
  ];

  const isRecommended =
    config.imputeAge === DEFAULT_CLEANING_CONFIG.imputeAge &&
    config.imputeEmbarked === DEFAULT_CLEANING_CONFIG.imputeEmbarked &&
    config.dropDeck === DEFAULT_CLEANING_CONFIG.dropDeck &&
    config.removeDuplicates === DEFAULT_CLEANING_CONFIG.removeDuplicates &&
    config.standardizeTypes === DEFAULT_CLEANING_CONFIG.standardizeTypes;

  const isRaw = !cleaning.anyStepEnabled;

  return (
    <div className="space-y-6">
      <SectionHeader
        kicker="Data Preparation"
        title="Data Cleaning"
        description="Apply each cleaning step transparently without removing rows blindly. Toggle any operation to inspect its live before-and-after impact across every chart and report section."
        actions={
          <>
            <button
              type="button"
              disabled={isRaw}
              onClick={() => onChangeConfig(RAW_CLEANING_CONFIG)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset to Raw
            </button>
            <button
              type="button"
              disabled={isRecommended}
              onClick={() => onChangeConfig(DEFAULT_CLEANING_CONFIG)}
              className="px-3.5 py-2 text-[13px] font-medium text-[#0F2D59] bg-white border border-[#0F2D59] hover:bg-[#E8F0F8] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              Apply Recommended
            </button>
            <button
              type="button"
              onClick={onDownloadCleanedCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Cleaned CSV
            </button>
          </>
        }
      />

      {/* Before vs After Summary Table + Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 md:px-6 py-4 border-b border-slate-200">
            <h2 className="text-[16px] font-semibold text-slate-900">Before vs. After Cleaning Summary</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Compares the unmodified uploaded CSV against the active cleaned table
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <tr>
                  <th className="px-5 py-2.5">Metric</th>
                  <th className="px-4 py-2.5 text-right">Raw</th>
                  <th className="px-4 py-2.5 text-right">After Cleaning</th>
                  <th className="px-5 py-2.5 text-right">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {beforeAfterRows.map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-medium text-slate-900">{row.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600">{row.before}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-[#0F2D59]">
                      {row.after}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono text-[12px] tabular-nums text-slate-600">
                      {row.delta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 md:p-6 flex flex-col">
          <h2 className="text-[16px] font-semibold text-slate-900">Missing Cells Removed</h2>
          <p className="text-[13px] text-slate-500 mt-0.5 mb-4">
            Before vs. after count for columns with missing values in the raw CSV
          </p>
          {missingComparisonData.length > 0 ? (
            <div className="flex-1 min-h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={missingComparisonData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="column" tick={{ fontSize: 12, fill: '#334155' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="before" name="Before" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                  <Bar dataKey="after" name="After" fill="#0F2D59" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-[13.5px] text-[#0D7A5F] py-16 text-center font-medium">
              The raw dataset contains zero missing values.
            </p>
          )}
        </section>
      </div>

      {/* Step 1: Identify missing values */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">01. Identify Missing Values in Every Column</h2>
            <p className="text-[13.5px] text-slate-600 mt-1 leading-relaxed">
              Before deciding whether to impute or drop a field, measure both the raw count and percentage of nulls.
              In this dataset, {formatInt(cleaning.before.missingSummary.filter((m) => m.missing > 0).length)} of{' '}
              {cleaning.before.cols} columns contain missing values ({formatInt(cleaning.before.totalMissingCells)}{' '}
              cells total).
            </p>
          </div>
          <span className="text-[12.5px] font-medium text-[#0D7A5F] whitespace-nowrap shrink-0">Diagnostic</span>
        </div>
        <p className="text-[13px] text-slate-700 font-mono">
          {cleaning.before.missingSummary.filter((m) => m.missing > 0).length > 0
            ? cleaning.before.missingSummary
                .filter((m) => m.missing > 0)
                .map((m) => `${m.column}: ${formatInt(m.missing)} (${formatPct(m.missingPct, 1)})`)
                .join('  ·  ')
            : 'No missing values detected.'}
        </p>
      </section>

      {/* Step 2: Impute Age by Pclass and Sex */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="text-[16px] font-semibold text-slate-900">
              02. Fill Missing Age by (Pclass, Sex) Group Median
            </h2>
            <p className="text-[13.5px] text-slate-600 mt-1 leading-relaxed">
              <strong>Why this method:</strong> Passenger age is right-skewed and differs strongly across ticket
              classes (1st-class travelers were substantially older on average than 3rd-class travelers). Replacing
              every missing age with a single global mean would distort age-group rates; using the median within each
              (Pclass, Sex) group resists outliers while preserving class structure.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-[13px] font-medium text-slate-800 cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={config.imputeAge}
              disabled={!cleaning.ageColumn}
              onChange={() => toggle('imputeAge')}
              className="w-4 h-4 accent-[#0F2D59] rounded cursor-pointer"
            />
            {config.imputeAge ? 'Enabled' : 'Disabled'}
          </label>
        </div>

        <CodeBlock
          compact
          code={`group_medians = df.groupby(["pclass", "sex"])["age"].transform("median")\ndf["age"] = df["age"].fillna(group_medians).fillna(df["age"].median())`}
        />

        {cleaning.ageImputationMatrix.length > 0 ? (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-[13px] text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <tr>
                  <th className="px-4 py-2.5">Passenger Class</th>
                  <th className="px-4 py-2.5">Sex</th>
                  <th className="px-4 py-2.5 text-right">Observed Ages</th>
                  <th className="px-4 py-2.5 text-right">Group Median (yrs)</th>
                  <th className="px-4 py-2.5 text-right">Missing Filled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cleaning.ageImputationMatrix.map((entry) => (
                  <tr key={`${entry.pclass}-${entry.sex}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 text-slate-900 font-medium">{entry.pclass}</td>
                    <td className="px-4 py-2 text-slate-700">{entry.sex}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                      {formatInt(entry.observedCount)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums font-medium text-[#0F2D59]">
                      {entry.median !== null ? formatNum(entry.median, 1) : '—'}
                      {entry.usedFallback ? ' (overall)' : ''}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                      {formatInt(entry.filledCount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[13px] text-slate-500">No age column found in this dataset.</p>
        )}
      </section>

      {/* Step 3: Impute Embarked with mode */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="text-[16px] font-semibold text-slate-900">03. Fill Missing Embarked Values with Mode</h2>
            <p className="text-[13.5px] text-slate-600 mt-1 leading-relaxed">
              <strong>Why this method:</strong> Embarkation port is categorical with very few missing entries.
              Replacing tiny gaps with the most frequent category (mode) retains those passengers without skewing the
              overall port distribution.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-[13px] font-medium text-slate-800 cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={config.imputeEmbarked}
              disabled={!cleaning.embarkedColumn}
              onChange={() => toggle('imputeEmbarked')}
              className="w-4 h-4 accent-[#0F2D59] rounded cursor-pointer"
            />
            {config.imputeEmbarked ? 'Enabled' : 'Disabled'}
          </label>
        </div>

        <CodeBlock compact code={`embarked_mode = df["embarked"].mode()[0]\ndf["embarked"] = df["embarked"].fillna(embarked_mode)`} />

        {cleaning.embarkedCounts.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-slate-700 tabular-nums">
            <span>
              Mode: <strong className="text-[#0F2D59] font-mono">{cleaning.embarkedMode}</strong>
            </span>
            <span>
              Filled: <strong className="font-mono">{formatInt(cleaning.embarkedFilledTotal)}</strong> embarked
              {cleaning.embarkTownFilledTotal > 0 ? ` · ${formatInt(cleaning.embarkTownFilledTotal)} embark_town` : ''}
            </span>
            <span className="text-slate-500">
              Counts: {cleaning.embarkedCounts.map((c) => `${c.label} = ${formatInt(c.count)}`).join(' · ')}
            </span>
          </div>
        ) : (
          <p className="text-[13px] text-slate-500">No embarkation column found in this dataset.</p>
        )}
      </section>

      {/* Step 4: Drop Deck column */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="text-[16px] font-semibold text-slate-900">
              04. Drop Sparse Deck Column (Too Many Missing Values)
            </h2>
            <p className="text-[13.5px] text-slate-600 mt-1 leading-relaxed">
              <strong>Why this method:</strong>{' '}
              {cleaning.droppedReason ??
                (cleaning.droppedColumnMissing > 0
                  ? `${formatInt(cleaning.droppedColumnMissing)} rows (${formatPct(cleaning.droppedColumnMissingPct, 1)}) are missing. Dropping rows instead would discard most of the dataset; dropping the sparse column preserves all passenger records.`
                  : 'No sparse Deck or Cabin column (≥50% missing) was found in this dataset.')}
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-[13px] font-medium text-slate-800 cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={config.dropDeck}
              onChange={() => toggle('dropDeck')}
              className="w-4 h-4 accent-[#0F2D59] rounded cursor-pointer"
            />
            {config.dropDeck ? 'Enabled' : 'Disabled'}
          </label>
        </div>

        <CodeBlock compact code={`df = df.drop(columns=["deck"])  # preserves all passenger rows`} />
      </section>

      {/* Step 5: Duplicate records */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="text-[16px] font-semibold text-slate-900">
              05. Identify Duplicate Records (Do Not Remove Blindly)
            </h2>
            <p className="text-[13.5px] text-slate-600 mt-1 leading-relaxed">
              <strong>Why disabled by default:</strong> Detected{' '}
              <span className="font-mono font-medium text-slate-900">{formatInt(cleaning.duplicatesFound)}</span> exact
              duplicate row{cleaning.duplicatesFound === 1 ? '' : 's'} after the above column updates. Because the
              Seaborn Titanic table omits unique keys like <code className="text-[12px]">PassengerId</code> and{' '}
              <code className="text-[12px]">Name</code>, distinct passengers of the same age, sex, class, and ticket
              fare can share identical rows. Keep this unchecked to preserve all real passengers, or enable it briefly
              to test sensitivity.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-[13px] font-medium text-slate-800 cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={config.removeDuplicates}
              disabled={cleaning.duplicatesFound === 0}
              onChange={() => toggle('removeDuplicates')}
              className="w-4 h-4 accent-[#0F2D59] rounded cursor-pointer"
            />
            {config.removeDuplicates ? 'Removing' : 'Retain (recommended)'}
          </label>
        </div>

        <CodeBlock
          compact
          code={`duplicates = df.duplicated().sum()\nprint(f"Duplicate rows found: {duplicates} (inspect before dropping)")`}
        />
      </section>

      {/* Step 6: Correct column data types */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-3xl">
            <h2 className="text-[16px] font-semibold text-slate-900">06. Verify & Correct Column Data Types</h2>
            <p className="text-[13.5px] text-slate-600 mt-1 leading-relaxed">
              <strong>Why this method:</strong> CSV files store every field as plain text. Trimming whitespace,
              normalizing casing (e.g., <code className="text-[12px]">male</code> /{' '}
              <code className="text-[12px]">female</code>), ensuring numeric types for calculations, and assigning{' '}
              <code className="text-[12px]">category</code> to low-cardinality fields prevent silent grouping bugs and
              reduce memory usage.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-[13px] font-medium text-slate-800 cursor-pointer shrink-0 select-none">
            <input
              type="checkbox"
              checked={config.standardizeTypes}
              onChange={() => toggle('standardizeTypes')}
              className="w-4 h-4 accent-[#0F2D59] rounded cursor-pointer"
            />
            {config.standardizeTypes ? 'Enabled' : 'Disabled'}
          </label>
        </div>

        <CodeBlock
          compact
          code={`for col in ["sex", "embarked", "class", "embark_town", "who"]:\n    if col in df.columns:\n        df[col] = df[col].astype("category")`}
        />

        {cleaning.dtypeChanges.length > 0 ? (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-[13px] text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <tr>
                  <th className="px-4 py-2.5">Column</th>
                  <th className="px-4 py-2.5">Raw Dtype</th>
                  <th className="px-4 py-2.5">Cleaned Dtype</th>
                  <th className="px-4 py-2.5">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cleaning.dtypeChanges.map((ch) => (
                  <tr key={ch.column} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-mono text-[12.5px] font-medium text-slate-900">{ch.column}</td>
                    <td className="px-4 py-2 font-mono text-[12px] text-slate-500">{ch.before}</td>
                    <td className="px-4 py-2 font-mono text-[12px] font-medium text-[#0D7A5F]">{ch.after}</td>
                    <td className="px-4 py-2 text-slate-600">{ch.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[13px] text-slate-500">
            {config.standardizeTypes
              ? 'All detected columns already matched their target data types.'
              : 'Enable type standardization to inspect recommended dtype conversions.'}
          </p>
        )}
      </section>
    </div>
  );
}

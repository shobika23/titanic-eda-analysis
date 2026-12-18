import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CleaningResult, EdaResults } from '../../types/eda';
import { formatCurrency, formatInt, formatNum, formatPct } from '../../lib/stats';
import { ChartCard } from '../ui/ChartCard';
import { CodeBlock } from '../ui/CodeBlock';
import { EmptyDataState } from '../ui/EmptyDataState';
import { SectionHeader } from '../ui/SectionHeader';

interface ExploratoryAnalysisProps {
  cleaning: CleaningResult;
  eda: EdaResults;
  onNavigateUpload: () => void;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: '6px',
  fontSize: '12.5px',
};

export function ExploratoryAnalysis({ cleaning, eda, onNavigateUpload }: ExploratoryAnalysisProps) {
  const [metricMode, setMetricMode] = useState<'rate' | 'count'>('rate');
  const [fareView, setFareView] = useState<'focused' | 'full'>('focused');

  if (eda.withSurvival === 0) {
    return (
      <div className="space-y-6">
        <SectionHeader
          kicker="Statistical Analysis"
          title="Exploratory Data Analysis"
          description="Compare survival rates across gender, passenger class, age groups, family size, embarkation port, and continuous distributions."
        />
        <EmptyDataState
          title="No survival column detected"
          description="Upload a CSV containing a 'survived' (0/1) or 'alive' (yes/no) column, or load one of the bundled Titanic datasets to run survival-rate comparisons."
          action={
            <button
              type="button"
              onClick={onNavigateUpload}
              className="px-4 py-2 text-[13.5px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md"
            >
              Go to Dataset Upload
            </button>
          }
        />
      </div>
    );
  }

  const fareBins =
    fareView === 'focused' && eda.fareOutlierCount > 0 ? eda.fareHistogramFocused : eda.fareHistogramFull;

  return (
    <div className="space-y-6">
      <SectionHeader
        kicker={`Statistical Analysis · ${cleaning.anyStepEnabled ? 'Cleaned dataset' : 'Raw dataset'} · n = ${formatInt(eda.withSurvival)}`}
        title="Exploratory Data Analysis"
        description="Compare actual survival rates and passenger counts across gender, passenger class, pd.cut() age groups, family size, embarkation port, and age/fare distributions."
        actions={
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-md">
            <button
              type="button"
              onClick={() => setMetricMode('rate')}
              className={`px-3.5 py-1.5 text-[13px] font-medium rounded transition-colors whitespace-nowrap ${
                metricMode === 'rate' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Survival Rate (%)
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('count')}
              className={`px-3.5 py-1.5 text-[13px] font-medium rounded transition-colors whitespace-nowrap ${
                metricMode === 'count' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Passenger Counts
            </button>
          </div>
        }
      />

      {/* Row 1: Gender & Passenger Class */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 1. Survival by Gender */}
        <ChartCard
          title="01. Survival by Gender"
          subtitle="Comparing female and male passenger survival outcomes"
          footnote={
            eda.byGender.length >= 2
              ? `Gap between ${eda.byGender[0].label} (${formatPct(eda.byGender[0].survivalRate, 1)}) and ${eda.byGender[1].label} (${formatPct(eda.byGender[1].survivalRate, 1)}): ${Math.abs(eda.byGender[0].survivalRate - eda.byGender[1].survivalRate).toFixed(1)} percentage points.`
              : undefined
          }
        >
          {eda.byGender.length > 0 ? (
            <>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={eda.byGender} margin={{ top: 20, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12.5, fill: '#0F172A' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis
                      domain={metricMode === 'rate' ? [0, 100] : [0, 'auto']}
                      tickFormatter={(v: number) => (metricMode === 'rate' ? `${v}%` : String(v))}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value, name) =>
                        metricMode === 'rate'
                          ? [`${Number(value ?? 0).toFixed(1)}%`, 'Survival Rate']
                          : [formatInt(Number(value ?? 0)), String(name)]
                      }
                    />
                    {metricMode === 'rate' ? (
                      <Bar dataKey="survivalRate" name="Survival Rate" radius={[4, 4, 0, 0]} maxBarSize={72} isAnimationActive={false}>
                        {eda.byGender.map((entry) => (
                          <Cell key={entry.key} fill={entry.key === 'female' ? '#0F2D59' : '#64748B'} />
                        ))}
                        <LabelList
                          dataKey="survivalRate"
                          position="top"
                          formatter={(v) => `${Number(v ?? 0).toFixed(1)}%`}
                          style={{ fontSize: 12, fontWeight: 600, fill: '#0F172A' }}
                        />
                      </Bar>
                    ) : (
                      <>
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="survived" name="Survived" stackId="a" fill="#0F2D59" maxBarSize={72} isAnimationActive={false} />
                        <Bar dataKey="nonSurvived" name="Non-Survived" stackId="a" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={72} isAnimationActive={false} />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 overflow-x-auto border-t border-slate-200 pt-3">
                <table className="w-full text-[12.5px] text-left">
                  <thead className="text-slate-500 font-medium">
                    <tr>
                      <th className="py-1.5">Gender</th>
                      <th className="py-1.5 text-right">Total</th>
                      <th className="py-1.5 text-right">Survived</th>
                      <th className="py-1.5 text-right">Non-Survived</th>
                      <th className="py-1.5 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {eda.byGender.map((g) => (
                      <tr key={g.key}>
                        <td className="py-1.5 font-sans font-medium text-slate-900">{g.label}</td>
                        <td className="py-1.5 text-right text-slate-700">{formatInt(g.total)}</td>
                        <td className="py-1.5 text-right text-slate-700">{formatInt(g.survived)}</td>
                        <td className="py-1.5 text-right text-slate-500">{formatInt(g.nonSurvived)}</td>
                        <td className="py-1.5 text-right font-semibold text-[#0F2D59]">{formatPct(g.survivalRate, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">No gender column found in this dataset.</p>
          )}
        </ChartCard>

        {/* 2. Survival by Passenger Class */}
        <ChartCard
          title="02. Survival by Passenger Class"
          subtitle="Comparing 1st, 2nd, and 3rd class ticket holders"
          footnote={
            eda.byClass.length >= 2
              ? `1st Class (${formatPct(eda.byClass[0]?.survivalRate, 1)}) vs. ${eda.byClass[eda.byClass.length - 1]?.label} (${formatPct(eda.byClass[eda.byClass.length - 1]?.survivalRate, 1)}).`
              : undefined
          }
        >
          {eda.byClass.length > 0 ? (
            <>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={eda.byClass} margin={{ top: 20, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12.5, fill: '#0F172A' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis
                      domain={metricMode === 'rate' ? [0, 100] : [0, 'auto']}
                      tickFormatter={(v: number) => (metricMode === 'rate' ? `${v}%` : String(v))}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value, name) =>
                        metricMode === 'rate'
                          ? [`${Number(value ?? 0).toFixed(1)}%`, 'Survival Rate']
                          : [formatInt(Number(value ?? 0)), String(name)]
                      }
                    />
                    {metricMode === 'rate' ? (
                      <Bar dataKey="survivalRate" name="Survival Rate" radius={[4, 4, 0, 0]} maxBarSize={64} isAnimationActive={false}>
                        {eda.byClass.map((entry, idx) => (
                          <Cell key={entry.key} fill={idx === 0 ? '#0F2D59' : idx === 1 ? '#3B6EA5' : '#94A3B8'} />
                        ))}
                        <LabelList
                          dataKey="survivalRate"
                          position="top"
                          formatter={(v) => `${Number(v ?? 0).toFixed(1)}%`}
                          style={{ fontSize: 12, fontWeight: 600, fill: '#0F172A' }}
                        />
                      </Bar>
                    ) : (
                      <>
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="survived" name="Survived" stackId="a" fill="#0F2D59" maxBarSize={64} isAnimationActive={false} />
                        <Bar dataKey="nonSurvived" name="Non-Survived" stackId="a" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={64} isAnimationActive={false} />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 overflow-x-auto border-t border-slate-200 pt-3">
                <table className="w-full text-[12.5px] text-left">
                  <thead className="text-slate-500 font-medium">
                    <tr>
                      <th className="py-1.5">Class</th>
                      <th className="py-1.5 text-right">Total</th>
                      <th className="py-1.5 text-right">Survived</th>
                      <th className="py-1.5 text-right">Median Fare</th>
                      <th className="py-1.5 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {eda.byClass.map((c) => {
                      const fareEntry = eda.fareStats.byClass.find((f) => f.label === c.label);
                      return (
                        <tr key={c.key}>
                          <td className="py-1.5 font-sans font-medium text-slate-900">{c.label}</td>
                          <td className="py-1.5 text-right text-slate-700">{formatInt(c.total)}</td>
                          <td className="py-1.5 text-right text-slate-700">{formatInt(c.survived)}</td>
                          <td className="py-1.5 text-right text-slate-600">{formatCurrency(fareEntry?.median)}</td>
                          <td className="py-1.5 text-right font-semibold text-[#0F2D59]">{formatPct(c.survivalRate, 1)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">No passenger class column found in this dataset.</p>
          )}
        </ChartCard>
      </div>

      {/* 3. Survival by Age Group (pd.cut) */}
      <ChartCard
        title="03. Survival by Age Group — pd.cut() Bands"
        subtitle="Child (0–12), Teen (13–19), Adult (20–39), Middle-aged (40–59), and Senior (60+) using right-inclusive edges with include_lowest=True for infants"
      >
        {eda.byAgeGroup.length > 0 ? (
          <div className="space-y-4">
            <CodeBlock
              compact
              code={`df["age_group"] = pd.cut(df["age"], bins=[0, 12, 19, 39, 59, 120], labels=["Child", "Teen", "Adult", "Middle-aged", "Senior"], right=True, include_lowest=True)`}
            />
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-7 h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={eda.byAgeGroup} margin={{ top: 20, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#0F172A' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis
                      domain={metricMode === 'rate' ? [0, 100] : [0, 'auto']}
                      tickFormatter={(v: number) => (metricMode === 'rate' ? `${v}%` : String(v))}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value, name, item) => {
                        const row = item?.payload as { rangeLabel?: string; total?: number } | undefined;
                        if (metricMode === 'rate') {
                          return [`${Number(value ?? 0).toFixed(1)}% (n=${row?.total ?? 0})`, `Rate · ${row?.rangeLabel ?? ''}`];
                        }
                        return [formatInt(Number(value ?? 0)), String(name)];
                      }}
                    />
                    {metricMode === 'rate' ? (
                      <Bar dataKey="survivalRate" name="Survival Rate" fill="#0F2D59" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
                        {eda.byAgeGroup.map((entry) => (
                          <Cell
                            key={entry.key}
                            fill={entry.key === 'Missing' ? '#94A3B8' : entry.key === 'Child' ? '#0F2D59' : '#3B6EA5'}
                          />
                        ))}
                        <LabelList
                          dataKey="survivalRate"
                          position="top"
                          formatter={(v) => `${Number(v ?? 0).toFixed(1)}%`}
                          style={{ fontSize: 11.5, fontWeight: 600, fill: '#0F172A' }}
                        />
                      </Bar>
                    ) : (
                      <>
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="survived" name="Survived" stackId="a" fill="#0F2D59" maxBarSize={56} isAnimationActive={false} />
                        <Bar dataKey="nonSurvived" name="Non-Survived" stackId="a" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false} />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="xl:col-span-5 overflow-x-auto">
                <table className="w-full text-[12.5px] text-left">
                  <thead className="text-slate-500 font-medium border-b border-slate-200">
                    <tr>
                      <th className="py-2">Age Group</th>
                      <th className="py-2">Range</th>
                      <th className="py-2 text-right">n</th>
                      <th className="py-2 text-right">Survived</th>
                      <th className="py-2 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {eda.byAgeGroup.map((g) => (
                      <tr key={g.key}>
                        <td className="py-2 font-sans font-medium text-slate-900">{g.label}</td>
                        <td className="py-2 font-sans text-slate-500">{g.rangeLabel}</td>
                        <td className="py-2 text-right text-slate-700">{formatInt(g.total)}</td>
                        <td className="py-2 text-right text-slate-700">{formatInt(g.survived)}</td>
                        <td className="py-2 text-right font-semibold text-[#0F2D59]">{formatPct(g.survivalRate, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-12 text-center">No age column found in this dataset.</p>
        )}
      </ChartCard>

      {/* Row 3: Family Size & Embarkation Port */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title="04. Survival by Family Size"
          subtitle="Derived as sibsp + parch + 1 (including the passenger; sizes 7 and above grouped)"
          footnote={
            eda.byAlone.length === 2
              ? `${eda.byAlone[0].label}: ${formatPct(eda.byAlone[0].survivalRate, 1)} (${eda.byAlone[0].survived}/${eda.byAlone[0].total}) · ${eda.byAlone[1].label}: ${formatPct(eda.byAlone[1].survivalRate, 1)} (${eda.byAlone[1].survived}/${eda.byAlone[1].total}). Small families (2–4) show notably higher survival than solo travelers or very large families.`
              : undefined
          }
        >
          {eda.byFamilySize.length > 0 ? (
            <div className="h-[265px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eda.byFamilySize} margin={{ top: 18, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#0F172A' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                  <YAxis
                    domain={metricMode === 'rate' ? [0, 100] : [0, 'auto']}
                    tickFormatter={(v: number) => (metricMode === 'rate' ? `${v}%` : String(v))}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value, name, item) => {
                      const row = item?.payload as { survived?: number; total?: number } | undefined;
                      return metricMode === 'rate'
                        ? [`${Number(value ?? 0).toFixed(1)}% (${row?.survived ?? 0}/${row?.total ?? 0})`, 'Survival Rate']
                        : [formatInt(Number(value ?? 0)), String(name)];
                    }}
                  />
                  {metricMode === 'rate' ? (
                    <Bar dataKey="survivalRate" name="Survival Rate" fill="#3B6EA5" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                      <LabelList
                        dataKey="survivalRate"
                        position="top"
                        formatter={(v) => `${Number(v ?? 0).toFixed(0)}%`}
                        style={{ fontSize: 11, fontWeight: 600, fill: '#0F172A' }}
                      />
                    </Bar>
                  ) : (
                    <>
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="survived" name="Survived" stackId="a" fill="#0F2D59" maxBarSize={44} isAnimationActive={false} />
                      <Bar dataKey="nonSurvived" name="Non-Survived" stackId="a" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
                    </>
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">No sibsp or parch columns found in this dataset.</p>
          )}
        </ChartCard>

        <ChartCard
          title="05. Survival by Embarkation Port"
          subtitle="Includes 1st-class passenger share to show how port differences reflect ticket mix"
        >
          {eda.byEmbarked.length > 0 ? (
            <>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={eda.byEmbarked} margin={{ top: 18, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11.5, fill: '#0F172A' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                    <YAxis
                      domain={metricMode === 'rate' ? [0, 100] : [0, 'auto']}
                      tickFormatter={(v: number) => (metricMode === 'rate' ? `${v}%` : String(v))}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value, name, item) => {
                        const row = item?.payload as { survived?: number; total?: number } | undefined;
                        return metricMode === 'rate'
                          ? [`${Number(value ?? 0).toFixed(1)}% (${row?.survived ?? 0}/${row?.total ?? 0})`, 'Survival Rate']
                          : [formatInt(Number(value ?? 0)), String(name)];
                      }}
                    />
                    {metricMode === 'rate' ? (
                      <Bar dataKey="survivalRate" name="Survival Rate" radius={[4, 4, 0, 0]} maxBarSize={60} isAnimationActive={false}>
                        {eda.byEmbarked.map((entry, idx) => (
                          <Cell key={entry.key} fill={idx === 0 ? '#0F2D59' : idx === 1 ? '#3B6EA5' : '#64748B'} />
                        ))}
                        <LabelList
                          dataKey="survivalRate"
                          position="top"
                          formatter={(v) => `${Number(v ?? 0).toFixed(1)}%`}
                          style={{ fontSize: 11.5, fontWeight: 600, fill: '#0F172A' }}
                        />
                      </Bar>
                    ) : (
                      <>
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="survived" name="Survived" stackId="a" fill="#0F2D59" maxBarSize={60} isAnimationActive={false} />
                        <Bar dataKey="nonSurvived" name="Non-Survived" stackId="a" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={60} isAnimationActive={false} />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 overflow-x-auto border-t border-slate-200 pt-3">
                <table className="w-full text-[12.5px] text-left">
                  <thead className="text-slate-500 font-medium">
                    <tr>
                      <th className="py-1.5">Port</th>
                      <th className="py-1.5 text-right">n</th>
                      <th className="py-1.5 text-right">1st Class %</th>
                      <th className="py-1.5 text-right">Median Fare</th>
                      <th className="py-1.5 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {eda.byEmbarked.map((e) => (
                      <tr key={e.key}>
                        <td className="py-1.5 font-sans font-medium text-slate-900">{e.label}</td>
                        <td className="py-1.5 text-right text-slate-700">{formatInt(e.total)}</td>
                        <td className="py-1.5 text-right text-slate-600">{formatPct(e.firstClassPct, 1)}</td>
                        <td className="py-1.5 text-right text-slate-600">{formatCurrency(e.medianFare)}</td>
                        <td className="py-1.5 text-right font-semibold text-[#0F2D59]">{formatPct(e.survivalRate, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">No embarkation column found in this dataset.</p>
          )}
        </ChartCard>
      </div>

      {/* Row 4: Age & Fare Distributions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title="06. Passenger Distribution by Age"
          subtitle="5-year histogram bins stacked by survival outcome"
          footnote={
            eda.ageStats.count > 0
              ? `n = ${formatInt(eda.ageStats.count)} · Mean ${formatNum(eda.ageStats.mean, 1)} yrs · Median ${formatNum(eda.ageStats.median, 1)} yrs · Std ${formatNum(eda.ageStats.std, 1)} · Range ${formatNum(eda.ageStats.min, 2)}–${formatNum(eda.ageStats.max, 1)} yrs.`
              : undefined
          }
        >
          {eda.ageStats.count > 0 ? (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eda.ageHistogram} margin={{ top: 8, right: 12, left: -12, bottom: 4 }} barCategoryGap={2}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#475569' }} interval={1} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: '#F1F5F9' }} contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="survived" name="Survived" stackId="age" fill="#0F2D59" isAnimationActive={false} />
                  <Bar dataKey="nonSurvived" name="Non-Survived" stackId="age" fill="#CBD5E1" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">No valid numeric age values available.</p>
          )}
        </ChartCard>

        <ChartCard
          title="07. Ticket Fare Distribution"
          subtitle={
            fareView === 'focused' && eda.fareOutlierCount > 0
              ? `Focused on £0–£150 (${formatInt(eda.fareOutlierCount)} high-fare records above £150 omitted from bars)`
              : 'Full ticket fare range across all recorded passengers'
          }
          controls={
            eda.fareOutlierCount > 0 ? (
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setFareView('focused')}
                  className={`px-2.5 py-1 text-[12px] font-medium rounded whitespace-nowrap ${
                    fareView === 'focused' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  £0–£150
                </button>
                <button
                  type="button"
                  onClick={() => setFareView('full')}
                  className={`px-2.5 py-1 text-[12px] font-medium rounded whitespace-nowrap ${
                    fareView === 'full' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Full range
                </button>
              </div>
            ) : null
          }
          footnote={
            eda.fareStats.count > 0
              ? `Mean ${formatCurrency(eda.fareStats.mean)} vs. Median ${formatCurrency(eda.fareStats.median)} (IQR ${formatCurrency(eda.fareStats.q25)}–${formatCurrency(eda.fareStats.q75)}, max ${formatCurrency(eda.fareStats.max)}, ${formatInt(eda.fareStats.zeroCount)} zero-fare records).`
              : undefined
          }
        >
          {eda.fareStats.count > 0 ? (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fareBins} margin={{ top: 8, right: 12, left: -12, bottom: 4 }} barCategoryGap={2}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#475569' }} interval={1} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: '#F1F5F9' }} contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="survived" name="Survived" stackId="fare" fill="#0F2D59" isAnimationActive={false} />
                  <Bar dataKey="nonSurvived" name="Non-Survived" stackId="fare" fill="#CBD5E1" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-16 text-center">No valid numeric fare values available.</p>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

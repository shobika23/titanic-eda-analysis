import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CleaningResult } from '../../types/eda';
import { computeEda, getRowEmbarked, getRowPclass, getRowSex } from '../../lib/edaEngine';
import { formatCurrency, formatInt, formatNum, formatPct } from '../../lib/stats';
import { ChartCard } from '../ui/ChartCard';
import { EmptyDataState } from '../ui/EmptyDataState';
import { SectionHeader } from '../ui/SectionHeader';

interface VisualAnalyticsProps {
  cleaning: CleaningResult;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: '6px',
  fontSize: '12.5px',
};

const PIE_SURVIVAL_COLORS = ['#0F2D59', '#CBD5E1'];
const PIE_SURVIVAL_SWATCH = ['bg-[#0F2D59]', 'bg-[#CBD5E1]'];
const PIE_CLASS_COLORS = ['#0F2D59', '#3B6EA5', '#94A3B8', '#CBD5E1'];
const PIE_CLASS_SWATCH = ['bg-[#0F2D59]', 'bg-[#3B6EA5]', 'bg-[#94A3B8]', 'bg-[#CBD5E1]'];

export function VisualAnalytics({ cleaning }: VisualAnalyticsProps) {
  const [classFilter, setClassFilter] = useState<string>('all');
  const [sexFilter, setSexFilter] = useState<string>('all');
  const [portFilter, setPortFilter] = useState<string>('all');

  const filteredRows = useMemo(() => {
    return cleaning.rows.filter((row) => {
      if (classFilter !== 'all') {
        const pc = getRowPclass(row, cleaning.mapping);
        if (String(pc) !== classFilter) return false;
      }
      if (sexFilter !== 'all') {
        const sx = getRowSex(row, cleaning.mapping);
        if (sx !== sexFilter) return false;
      }
      if (portFilter !== 'all') {
        const em = getRowEmbarked(row, cleaning.mapping);
        if (em !== portFilter) return false;
      }
      return true;
    });
  }, [cleaning.rows, cleaning.mapping, classFilter, sexFilter, portFilter]);

  const eda = useMemo(() => computeEda(filteredRows, cleaning.mapping), [filteredRows, cleaning.mapping]);

  const hasFilters = classFilter !== 'all' || sexFilter !== 'all' || portFilter !== 'all';
  const resetFilters = () => {
    setClassFilter('all');
    setSexFilter('all');
    setPortFilter('all');
  };

  const survivalPie =
    eda.withSurvival > 0
      ? [
          { name: 'Survived', value: eda.survivors },
          { name: 'Did Not Survive', value: eda.nonSurvivors },
        ]
      : [];

  const classPie = eda.byClass.map((c) => ({ name: c.label, value: c.total }));

  const segBtn = (active: boolean) =>
    `px-3 py-1.5 text-[12.5px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
      active ? 'bg-[#0F2D59] text-white' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
    }`;

  return (
    <div className="space-y-6">
      <SectionHeader
        kicker="Interactive Charts"
        title="Visual Analytics"
        description="Slice the dataset across passenger class, gender, and embarkation port. Pie charts, comparison bars, histograms, and summary metrics update immediately for the active selection."
        actions={
          hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Filters
            </button>
          ) : null
        }
      />

      {/* Interactive cross-filter toolbar */}
      <section
        aria-label="Chart filters"
        className="bg-white border border-slate-200 rounded-lg p-4 md:p-5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] font-medium text-slate-500">Class</span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
              {[
                { v: 'all', l: 'All' },
                { v: '1', l: '1st' },
                { v: '2', l: '2nd' },
                { v: '3', l: '3rd' },
              ].map((opt) => (
                <button key={opt.v} type="button" onClick={() => setClassFilter(opt.v)} className={segBtn(classFilter === opt.v)}>
                  {opt.l}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[12.5px] font-medium text-slate-500">Gender</span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
              {[
                { v: 'all', l: 'All' },
                { v: 'female', l: 'Female' },
                { v: 'male', l: 'Male' },
              ].map((opt) => (
                <button key={opt.v} type="button" onClick={() => setSexFilter(opt.v)} className={segBtn(sexFilter === opt.v)}>
                  {opt.l}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[12.5px] font-medium text-slate-500">Port</span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
              {[
                { v: 'all', l: 'All' },
                { v: 'S', l: 'S' },
                { v: 'C', l: 'C' },
                { v: 'Q', l: 'Q' },
              ].map((opt) => (
                <button key={opt.v} type="button" onClick={() => setPortFilter(opt.v)} className={segBtn(portFilter === opt.v)}>
                  {opt.l}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-[13px] text-slate-600 tabular-nums">
          Showing <strong className="text-slate-900">{formatInt(filteredRows.length)}</strong> of{' '}
          {formatInt(cleaning.rows.length)} passengers
        </p>
      </section>

      {filteredRows.length === 0 ? (
        <EmptyDataState
          title="No passengers match these filters"
          description="Try clearing one or more filter controls to return to the dataset."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 text-[13.5px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <>
          {/* Filtered KPI summary strip */}
          <section className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200">
            {[
              { label: 'Selected Passengers', value: formatInt(eda.total), sub: `${formatInt(eda.survivors)} survived` },
              { label: 'Survival Rate', value: eda.withSurvival > 0 ? formatPct(eda.survivalRate, 1) : '—', sub: `${formatInt(eda.nonSurvivors)} non-survived` },
              { label: 'Average Age', value: eda.ageStats.mean !== null ? `${formatNum(eda.ageStats.mean, 1)} yrs` : '—', sub: eda.ageStats.median !== null ? `Median ${formatNum(eda.ageStats.median, 1)} yrs` : 'No age data' },
              { label: 'Median Fare', value: formatCurrency(eda.fareStats.median), sub: eda.fareStats.mean !== null ? `Mean ${formatCurrency(eda.fareStats.mean)}` : 'No fare data' },
            ].map((stat) => (
              <div key={stat.label} className="p-4 md:p-5">
                <p className="text-[12.5px] text-slate-500">{stat.label}</p>
                <p className="mt-1.5 text-[24px] font-bold text-[#0F2D59] font-display tabular-nums leading-none">
                  {stat.value}
                </p>
                <p className="mt-2 text-[12px] text-slate-500 tabular-nums">{stat.sub}</p>
              </div>
            ))}
          </section>

          {/* Row 1: Pie / Donut Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard
              title="Overall Survival Share"
              subtitle="Proportion of survivors vs. non-survivors in the active slice"
            >
              {survivalPie.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
                  <div className="sm:col-span-7 h-[230px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={survivalPie}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={90}
                          paddingAngle={2}
                          isAnimationActive={false}
                        >
                          {survivalPie.map((entry, idx) => (
                            <Cell key={entry.name} fill={PIE_SURVIVAL_COLORS[idx % PIE_SURVIVAL_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          formatter={(value, name) => {
                            const n = Number(value ?? 0);
                            const pct = eda.withSurvival > 0 ? (n / eda.withSurvival) * 100 : 0;
                            return [`${formatInt(n)} (${pct.toFixed(1)}%)`, String(name)];
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="sm:col-span-5 space-y-3 text-[13px]">
                    {survivalPie.map((item, idx) => (
                      <div key={item.name} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-slate-700">
                          <span
                            className={`w-3 h-3 rounded-xs shrink-0 ${PIE_SURVIVAL_SWATCH[idx % PIE_SURVIVAL_SWATCH.length]}`}
                            aria-hidden="true"
                          />
                          {item.name}
                        </span>
                        <span className="font-mono tabular-nums font-medium text-slate-900">
                          {formatInt(item.value)} ({((item.value / eda.withSurvival) * 100).toFixed(1)}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-14 text-center">No survival outcome values available.</p>
              )}
            </ChartCard>

            <ChartCard
              title="Passenger Class Composition"
              subtitle="Distribution of selected passengers across ticket tiers"
            >
              {classPie.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
                  <div className="sm:col-span-7 h-[230px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={classPie}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={90}
                          paddingAngle={2}
                          isAnimationActive={false}
                        >
                          {classPie.map((entry, idx) => (
                            <Cell key={entry.name} fill={PIE_CLASS_COLORS[idx % PIE_CLASS_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={TOOLTIP_STYLE}
                          formatter={(value, name) => {
                            const n = Number(value ?? 0);
                            const pct = eda.withSurvival > 0 ? (n / eda.withSurvival) * 100 : 0;
                            return [`${formatInt(n)} (${pct.toFixed(1)}%)`, String(name)];
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="sm:col-span-5 space-y-3 text-[13px]">
                    {eda.byClass.map((item, idx) => (
                      <div key={item.key} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-slate-700">
                          <span
                            className={`w-3 h-3 rounded-xs shrink-0 ${PIE_CLASS_SWATCH[idx % PIE_CLASS_SWATCH.length]}`}
                            aria-hidden="true"
                          />
                          {item.label}
                        </span>
                        <span className="font-mono tabular-nums font-medium text-slate-900">
                          {formatInt(item.total)} ({item.sharePct.toFixed(1)}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-14 text-center">No class data available.</p>
              )}
            </ChartCard>
          </div>

          {/* Row 2: Comparison Charts */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ChartCard
              title="Gender × Class Survival Comparison"
              subtitle="Grouped survival percentage comparing female and male passengers inside each class"
            >
              {eda.genderByClass.length > 0 ? (
                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eda.genderByClass} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="pclass" tick={{ fontSize: 12, fill: '#0F172A' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                      <YAxis domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        cursor={{ fill: '#F1F5F9' }}
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value, name) =>
                          value === null || value === undefined ? ['—', String(name)] : [`${Number(value).toFixed(1)}%`, String(name)]
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="femaleRate" name="Female (%)" fill="#0F2D59" radius={[4, 4, 0, 0]} maxBarSize={42} isAnimationActive={false} />
                      <Bar dataKey="maleRate" name="Male (%)" fill="#608FC0" radius={[4, 4, 0, 0]} maxBarSize={42} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-14 text-center">No class/gender comparison available.</p>
              )}
            </ChartCard>

            <ChartCard
              title="Age Group × Gender Survival Comparison"
              subtitle="Survival rate across pd.cut() age bands split by gender"
            >
              {eda.ageGroupByGender.some((r) => r.femaleTotal > 0 || r.maleTotal > 0) ? (
                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eda.ageGroupByGender} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="group" tick={{ fontSize: 11.5, fill: '#0F172A' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                      <YAxis domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        cursor={{ fill: '#F1F5F9' }}
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value, name) =>
                          value === null || value === undefined ? ['—', String(name)] : [`${Number(value).toFixed(1)}%`, String(name)]
                        }
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="femaleRate" name="Female (%)" fill="#0F2D59" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                      <Bar dataKey="maleRate" name="Male (%)" fill="#608FC0" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-14 text-center">No age/gender comparison available.</p>
              )}
            </ChartCard>
          </div>

          {/* Row 3: Histogram & Fare Comparison */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ChartCard
              title="Age Histogram (Filtered)"
              subtitle="Passenger count in 5-year intervals stacked by survival status"
            >
              {eda.ageStats.count > 0 ? (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eda.ageHistogram} margin={{ top: 8, right: 12, left: -12, bottom: 4 }} barCategoryGap={2}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: '#475569' }} interval={1} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: '#F1F5F9' }} contentStyle={TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="survived" name="Survived" stackId="a" fill="#0F2D59" isAnimationActive={false} />
                      <Bar dataKey="nonSurvived" name="Non-Survived" stackId="a" fill="#CBD5E1" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-14 text-center">No age values available.</p>
              )}
            </ChartCard>

            <ChartCard
              title="Mean vs. Median Fare by Class"
              subtitle="Illustrates right-skew in ticket prices where high outliers pull the mean above the median"
            >
              {eda.fareStats.byClass.length > 0 ? (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eda.fareStats.byClass} margin={{ top: 8, right: 16, left: -6, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#0F172A' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                      <YAxis tickFormatter={(v: number) => `£${v}`} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        cursor={{ fill: '#F1F5F9' }}
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value, name) => [formatCurrency(Number(value ?? 0)), String(name)]}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="mean" name="Mean Fare" fill="#0F2D59" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
                      <Bar dataKey="median" name="Median Fare" fill="#3B6EA5" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-14 text-center">No fare data available.</p>
              )}
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}

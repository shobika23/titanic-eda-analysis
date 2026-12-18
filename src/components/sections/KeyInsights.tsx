import { FileText, RefreshCw } from 'lucide-react';
import type { AiNarrative, CleaningResult, EdaResults } from '../../types/eda';
import { formatInt, formatPct } from '../../lib/stats';
import { SectionHeader } from '../ui/SectionHeader';

interface KeyInsightsProps {
  cleaning: CleaningResult;
  eda: EdaResults;
  narrative: AiNarrative | null;
  narrativeLoading: boolean;
  narrativeError: string | null;
  onGenerateNarrative: () => void;
}

export function KeyInsights({
  cleaning,
  eda,
  narrative,
  narrativeLoading,
  narrativeError,
  onGenerateNarrative,
}: KeyInsightsProps) {
  return (
    <div className="space-y-6">
      <SectionHeader
        kicker={`Data-Backed Findings · ${cleaning.anyStepEnabled ? 'Cleaned dataset' : 'Raw dataset'} · n = ${formatInt(eda.withSurvival)}`}
        title="Key Insights"
        description="Three primary analytical questions answered strictly from live calculated dataset results. Every figure, direction, ratio, and explanation recalculates automatically when you upload a new dataset or toggle cleaning steps."
      />

      {/* Three Major Findings */}
      <div className="space-y-5">
        {eda.findings.map((finding) => (
          <article
            key={finding.id}
            className="bg-white border border-slate-200 rounded-lg p-6 md:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-7 space-y-3">
              <p className="text-[13px] font-medium text-slate-500 tabular-nums">
                Finding {finding.number}
              </p>
              <h2 className="text-[20px] font-bold text-slate-900 leading-snug">{finding.question}</h2>
              <p className="text-[15.5px] font-semibold text-[#0F2D59] leading-snug">
                {finding.headlineResult}
              </p>
              <p className="text-[14px] text-slate-600 leading-relaxed max-w-2xl">
                {finding.explanation}
              </p>
            </div>

            <div className="lg:col-span-5 lg:border-l lg:border-slate-200 lg:pl-6 space-y-4">
              <div>
                <p className="text-[12.5px] text-slate-500">Numerical comparison</p>
                <p className="mt-1 text-[28px] font-bold text-[#0F2D59] font-display tabular-nums leading-none">
                  {finding.comparisonMetric}
                </p>
                <p className="mt-1.5 text-[12.5px] text-slate-500">{finding.comparisonSublabel}</p>
              </div>

              {finding.bars.length > 0 ? (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  {finding.bars.map((bar) => (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[12.5px] gap-2">
                        <span className="font-medium text-slate-800">{bar.label}</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          <strong className="text-slate-900">{bar.value.toFixed(1)}%</strong> · {bar.detail}
                        </span>
                      </div>
                      <svg className="w-full h-2 block rounded-xs overflow-hidden" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
                        <rect x="0" y="0" width="100" height="8" fill="#F1F5F9" />
                        <rect
                          x="0"
                          y="0"
                          width={Math.max(0, Math.min(100, bar.value))}
                          height="8"
                          fill={bar.primary ? '#0F2D59' : '#608FC0'}
                        />
                      </svg>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      {/* Compounding Gender × Class Cross-Tab */}
      {eda.genderByClass.length > 0 ? (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-[16px] font-semibold text-slate-900">
              Combined Factor Matrix — Gender × Passenger Class
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Shows how gender priority and ticket class interacted within the same passengers
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px] text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <tr>
                  <th className="px-6 py-3">Passenger Class</th>
                  <th className="px-6 py-3 text-right">Female Survival</th>
                  <th className="px-6 py-3 text-right">Female (Survived / Total)</th>
                  <th className="px-6 py-3 text-right">Male Survival</th>
                  <th className="px-6 py-3 text-right">Male (Survived / Total)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {eda.genderByClass.map((row) => (
                  <tr key={row.pclass} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-sans font-semibold text-slate-900">{row.pclass}</td>
                    <td className="px-6 py-3 text-right font-semibold text-[#0F2D59]">
                      {row.femaleRate !== null ? formatPct(row.femaleRate, 1) : '—'}
                    </td>
                    <td className="px-6 py-3 text-right text-slate-600">
                      {formatInt(row.femaleSurvived)} / {formatInt(row.femaleTotal)}
                    </td>
                    <td className="px-6 py-3 text-right font-semibold text-slate-800">
                      {row.maleRate !== null ? formatPct(row.maleRate, 1) : '—'}
                    </td>
                    <td className="px-6 py-3 text-right text-slate-600">
                      {formatInt(row.maleSurvived)} / {formatInt(row.maleTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Optional Gemini AI Narrative Explanation */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 md:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-[17px] font-semibold text-slate-900">
              Natural-Language Explanation (Optional Gemini API)
            </h2>
            <p className="text-[13.5px] text-slate-600 mt-1 leading-relaxed">
              Sends only the verified aggregate statistics shown above to the server-side Gemini
              endpoint (<code className="text-[12px]">gemini-4-hydrogen</code>) to draft a plain-English
              narrative interpretation that can also be included in your PDF report.
            </p>
          </div>
          <button
            type="button"
            disabled={narrativeLoading || eda.withSurvival === 0}
            onClick={onGenerateNarrative}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-55"
          >
            {narrativeLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="w-4 h-4" aria-hidden="true" />
            )}
            {narrativeLoading ? 'Generating…' : narrative ? 'Regenerate Narrative' : 'Generate AI Narrative'}
          </button>
        </div>

        {narrativeError ? (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-md px-4 py-3 text-[13px] text-[#B91C1C]">
            {narrativeError}
          </div>
        ) : null}

        {narrativeLoading ? (
          <div className="space-y-3 pt-2" aria-busy="true" aria-label="Generating AI explanation">
            <div className="h-4 bg-slate-100 rounded w-3/4" />
            <div className="h-4 bg-slate-100 rounded w-full" />
            <div className="h-4 bg-slate-100 rounded w-5/6" />
          </div>
        ) : narrative ? (
          <div className="pt-3 border-t border-slate-200 space-y-4">
            <p className="text-[12px] text-slate-500">
              Generated with {narrative.model} · {new Date(narrative.generatedAt).toLocaleString('en-US')}
            </p>
            <div className="space-y-1">
              <h3 className="text-[14px] font-semibold text-slate-900">Executive Summary</h3>
              <p className="text-[14px] text-slate-700 leading-relaxed">{narrative.executiveSummary}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <h3 className="text-[13.5px] font-semibold text-[#0F2D59]">Gender Pattern</h3>
                <p className="text-[13.5px] text-slate-600 leading-relaxed">{narrative.genderExplanation}</p>
              </div>
              <div className="space-y-1">
                <h3 className="text-[13.5px] font-semibold text-[#0F2D59]">Passenger Class Pattern</h3>
                <p className="text-[13.5px] text-slate-600 leading-relaxed">{narrative.classExplanation}</p>
              </div>
              <div className="space-y-1">
                <h3 className="text-[13.5px] font-semibold text-[#0F2D59]">Age Group Pattern</h3>
                <p className="text-[13.5px] text-slate-600 leading-relaxed">{narrative.ageExplanation}</p>
              </div>
            </div>
            <p className="text-[12.5px] text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
              <strong className="text-slate-700">Methodology note:</strong> {narrative.methodologyNote}
            </p>
          </div>
        ) : (
          <p className="text-[13px] text-slate-500 pt-2 border-t border-slate-100">
            No AI narrative generated yet. All three numerical findings above are always computed
            deterministically without requiring an external API call.
          </p>
        )}
      </section>
    </div>
  );
}

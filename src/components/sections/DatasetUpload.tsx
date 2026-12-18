import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search, Upload } from 'lucide-react';
import type { CleaningResult, ParsedDataset } from '../../types/eda';
import { formatInt, formatPct, isMissing } from '../../lib/stats';
import { SectionHeader } from '../ui/SectionHeader';

interface DatasetUploadProps {
  dataset: ParsedDataset;
  cleaning: CleaningResult;
  loadingSample: string | null;
  uploadError: string | null;
  onUploadFile: (file: File) => void;
  onLoadSample: (variant: 'seaborn' | 'kaggle') => void;
  onDownloadRawCsv: () => void;
}

export function DatasetUpload({
  dataset,
  cleaning,
  loadingSample,
  uploadError,
  onUploadFile,
  onLoadSample,
  onDownloadRawCsv,
}: DatasetUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [viewMode, setViewMode] = useState<'raw' | 'cleaned'>('raw');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const activeInspection = viewMode === 'cleaned' && cleaning.anyStepEnabled ? cleaning.after : cleaning.before;
  const activeHeaders = viewMode === 'cleaned' && cleaning.anyStepEnabled ? cleaning.headers : dataset.headers;
  const activeRows = viewMode === 'cleaned' && cleaning.anyStepEnabled ? cleaning.rows : dataset.rows;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeRows;
    return activeRows.filter((row) =>
      activeHeaders.some((h) => {
        const v = row[h];
        if (isMissing(v)) return 'null'.includes(q) || 'na'.includes(q);
        return String(v).toLowerCase().includes(q);
      }),
    );
  }, [activeRows, activeHeaders, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPage(1);
    setSearchQuery('');
    setViewMode('raw');
    onUploadFile(files[0]);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        kicker="Data Ingestion"
        title="Dataset Upload"
        description="Upload any Titanic-compatible CSV file or load one of the two bundled canonical 891-row datasets. All inspection tables, cleaning steps, charts, and report sections recalculate automatically."
        actions={
          <button
            type="button"
            onClick={onDownloadRawCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Active CSV
          </button>
        }
      />

      {/* Upload dropzone + sample loader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`lg:col-span-7 bg-white rounded-lg border-2 border-dashed p-7 md:p-9 flex flex-col items-center justify-center text-center transition-colors ${
            dragging ? 'border-[#0F2D59] bg-[#E8F0F8]/50' : 'border-slate-300'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <Upload className="w-7 h-7 text-[#0F2D59]" aria-hidden="true" />
          <h2 className="mt-3 text-[16px] font-semibold text-slate-900">
            Drop a CSV file here, or choose from your computer
          </h2>
          <p className="mt-1.5 text-[13px] text-slate-500 max-w-md leading-relaxed">
            Automatically maps Seaborn (<code className="text-[12px]">survived, pclass, sex, age, deck</code>) and
            Kaggle (<code className="text-[12px]">Survived, Pclass, Name, Sex, Age, Cabin</code>) column headers.
            Supports up to 50,000 rows processed locally in your browser.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 px-5 py-2.5 text-[13.5px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Select CSV File
          </button>
        </div>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">Load Sample Dataset</h2>
            <p className="mt-1 text-[13px] text-slate-500 leading-relaxed">
              Both bundled CSVs are authentic 891-passenger Titanic datasets stored locally with no
              external download required.
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-slate-900">Seaborn Titanic</p>
                <p className="text-[12.5px] text-slate-500 tabular-nums mt-0.5">
                  891 rows · 15 cols · Includes deck (688 missing) & 107 duplicates
                </p>
              </div>
              <button
                type="button"
                disabled={loadingSample !== null}
                onClick={() => {
                  setPage(1);
                  setSearchQuery('');
                  onLoadSample('seaborn');
                }}
                className="px-3.5 py-2 text-[13px] font-medium text-[#0F2D59] border border-[#0F2D59] hover:bg-[#E8F0F8] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {loadingSample === 'seaborn' ? 'Loading…' : 'Load Sample'}
              </button>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-slate-900">Kaggle Titanic (train.csv)</p>
                <p className="text-[12.5px] text-slate-500 tabular-nums mt-0.5">
                  891 rows · 12 cols · Includes Name, Ticket, Cabin (0 duplicates)
                </p>
              </div>
              <button
                type="button"
                disabled={loadingSample !== null}
                onClick={() => {
                  setPage(1);
                  setSearchQuery('');
                  onLoadSample('kaggle');
                }}
                className="px-3.5 py-2 text-[13px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {loadingSample === 'kaggle' ? 'Loading…' : 'Load Kaggle'}
              </button>
            </div>
          </div>

          <p className="text-[12px] text-slate-500">
            Active file: <span className="font-medium text-slate-800">{dataset.fileName}</span>
          </p>
        </section>
      </div>

      {/* Inline errors or parser notices */}
      {uploadError ? (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-lg px-5 py-3.5 text-[13.5px] text-[#B91C1C]">
          <span className="font-semibold">Upload failed:</span> {uploadError}
        </div>
      ) : null}

      {dataset.warnings.length > 0 ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-5 py-3.5 text-[13px] text-[#92400E] space-y-1">
          <p className="font-semibold">Dataset notes</p>
          {dataset.warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </div>
      ) : null}

      {/* Summary dimensions strip */}
      <section className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 divide-x divide-slate-200">
        {[
          { label: 'Rows', value: formatInt(activeInspection.rows) },
          { label: 'Columns', value: formatInt(activeInspection.cols) },
          { label: 'Total Cells', value: formatInt(activeInspection.totalCells) },
          {
            label: 'Missing Cells',
            value: `${formatInt(activeInspection.totalMissingCells)} (${formatPct(100 - activeInspection.completenessPct, 1)})`,
          },
          { label: 'Duplicate Rows', value: formatInt(activeInspection.duplicateCount) },
        ].map((item, idx) => (
          <div key={item.label} className={`p-4 md:p-5 ${idx === 4 ? 'col-span-2 lg:col-span-1' : ''}`}>
            <p className="text-[12.5px] text-slate-500">{item.label}</p>
            <p className="mt-1.5 text-[20px] font-bold text-slate-900 font-display tabular-nums">{item.value}</p>
          </div>
        ))}
      </section>

      {/* Column names & data types table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 md:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">Column Names & Inferred Data Types</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Showing {activeInspection.cols} columns ({viewMode === 'cleaned' && cleaning.anyStepEnabled ? 'after cleaning' : 'raw CSV'})
            </p>
          </div>
          {cleaning.anyStepEnabled ? (
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  setViewMode('raw');
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-[12.5px] font-medium rounded transition-colors whitespace-nowrap ${
                  viewMode === 'raw' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Raw ({dataset.headers.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('cleaned');
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-[12.5px] font-medium rounded transition-colors whitespace-nowrap ${
                  viewMode === 'cleaned' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cleaned ({cleaning.headers.length})
              </button>
            </div>
          ) : null}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <tr>
                <th className="px-4 py-2.5 w-12 text-right tabular-nums">#</th>
                <th className="px-4 py-2.5">Column</th>
                <th className="px-4 py-2.5">Inferred Dtype</th>
                <th className="px-4 py-2.5">EDA Role</th>
                <th className="px-4 py-2.5 text-right">Non-Null</th>
                <th className="px-4 py-2.5 text-right">Missing</th>
                <th className="px-4 py-2.5 text-right">Unique</th>
                <th className="px-4 py-2.5">Sample Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeInspection.columns.map((col) => (
                <tr key={col.name} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-right text-slate-400 font-mono text-[12px] tabular-nums">
                    {col.index}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[12.5px] font-medium text-slate-900">{col.name}</td>
                  <td className="px-4 py-2.5 font-mono text-[12px] text-[#0F2D59]">{col.dtype}</td>
                  <td className="px-4 py-2.5 text-slate-600">{col.role === 'other' ? '—' : col.role}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">{formatInt(col.nonNull)}</td>
                  <td
                    className={`px-4 py-2.5 text-right tabular-nums ${
                      col.missingPct >= 50
                        ? 'text-[#B91C1C] font-medium'
                        : col.missing > 0
                          ? 'text-[#B45309] font-medium'
                          : 'text-slate-400'
                    }`}
                  >
                    {col.missing > 0 ? `${formatInt(col.missing)} (${formatPct(col.missingPct, 1)})` : '0'}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">{formatInt(col.unique)}</td>
                  <td className="px-4 py-2.5 text-slate-600 max-w-[200px] truncate">{col.sample}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Searchable, paginated dataset preview */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 md:px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">Dataset Preview</h2>
            <p className="text-[13px] text-slate-500 mt-0.5 tabular-nums">
              Showing {formatInt(filteredRows.length)} matching row{filteredRows.length === 1 ? '' : 's'} of{' '}
              {formatInt(activeRows.length)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative flex-1 sm:flex-initial">
              <span className="sr-only">Search rows</span>
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter rows (e.g. female, null)…"
                className="w-full sm:w-60 pl-9 pr-3 py-2 text-[13px] bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F2D59]"
              />
            </label>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-3 py-2 text-[13px] bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:border-[#0F2D59]"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px] text-left border-collapse whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <tr>
                <th className="px-3.5 py-2.5 text-right text-slate-400 font-mono w-12">idx</th>
                {activeHeaders.map((h) => (
                  <th key={h} className="px-3.5 py-2.5 font-mono">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={activeHeaders.length + 1} className="px-6 py-10 text-center text-slate-500">
                    No rows match &ldquo;{searchQuery}&rdquo;.
                  </td>
                </tr>
              ) : (
                pagedRows.map((row, idx) => {
                  const rowIndex = (safePage - 1) * pageSize + idx;
                  return (
                    <tr key={rowIndex} className="hover:bg-slate-50/70">
                      <td className="px-3.5 py-2 text-right font-mono text-[11.5px] text-slate-400 tabular-nums">
                        {rowIndex}
                      </td>
                      {activeHeaders.map((h) => {
                        const val = row[h];
                        const missing = isMissing(val);
                        const isNum = typeof val === 'number';
                        return (
                          <td
                            key={h}
                            className={`px-3.5 py-2 max-w-[240px] truncate ${
                              missing
                                ? 'text-slate-400 italic font-mono text-[11.5px]'
                                : isNum
                                  ? 'text-right font-mono tabular-nums text-slate-800'
                                  : 'text-slate-800'
                            }`}
                            title={missing ? 'Missing (NaN)' : String(val)}
                          >
                            {missing ? 'NaN' : String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 md:px-6 py-3 border-t border-slate-200 flex items-center justify-between gap-4 text-[12.5px] text-slate-600">
          <span className="tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

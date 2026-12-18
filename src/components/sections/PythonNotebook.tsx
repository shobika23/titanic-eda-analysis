import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { ParsedDataset } from '../../types/eda';
import { buildNotebookCells, buildPlainPythonScript } from '../../lib/notebookBuilder';
import { copyToClipboard } from '../../lib/stats';
import { CodeBlock } from '../ui/CodeBlock';
import { SectionHeader } from '../ui/SectionHeader';

interface PythonNotebookProps {
  dataset: ParsedDataset;
  onDownloadNotebook: () => void;
  onDownloadRawCsv: () => void;
}

function renderMarkdownCell(source: string) {
  const lines = source.split('\n');
  return lines.map((line, idx) => {
    if (line.startsWith('# ')) {
      return (
        <h2 key={idx} className="text-[20px] font-bold text-slate-900 leading-snug mb-2">
          {line.slice(2)}
        </h2>
      );
    }
    if (line.startsWith('## ')) {
      return (
        <h3 key={idx} className="text-[16.5px] font-bold text-[#0F2D59] leading-snug mb-1.5">
          {line.slice(3)}
        </h3>
      );
    }
    if (line.startsWith('### ')) {
      return (
        <h4 key={idx} className="text-[14px] font-semibold text-slate-900 mt-3 mb-1">
          {line.slice(4)}
        </h4>
      );
    }
    if (line.startsWith('- ') || /^\d+\.\s/.test(line)) {
      const cleaned = line.replace(/^- /, '').replace(/^\d+\.\s/, '');
      return (
        <p key={idx} className="text-[13.5px] text-slate-700 leading-relaxed pl-3">
          {line.startsWith('- ') ? '· ' : `${line.match(/^\d+\./)?.[0]} `}
          {renderInlineFormatting(cleaned)}
        </p>
      );
    }
    if (!line.trim()) {
      return <div key={idx} className="h-2" />;
    }
    return (
      <p key={idx} className="text-[13.5px] text-slate-700 leading-relaxed">
        {renderInlineFormatting(line)}
      </p>
    );
  });
}

function renderInlineFormatting(text: string) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="font-mono text-[12px] text-[#0F2D59] bg-slate-100 px-1 py-0.5 rounded-xs">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function PythonNotebook({ dataset, onDownloadNotebook, onDownloadRawCsv }: PythonNotebookProps) {
  const [selectedSection, setSelectedSection] = useState<string>('All');
  const [copiedAll, setCopiedAll] = useState(false);

  const cells = useMemo(
    () => buildNotebookCells(dataset.fileName, dataset.schemaKind),
    [dataset.fileName, dataset.schemaKind],
  );

  const sections = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = ['All'];
    for (const c of cells) {
      if (!seen.has(c.section)) {
        seen.add(c.section);
        list.push(c.section);
      }
    }
    return list;
  }, [cells]);

  const codeCellCount = cells.filter((c) => c.cell_type === 'code').length;
  const markdownCellCount = cells.filter((c) => c.cell_type === 'markdown').length;

  const visibleCells = selectedSection === 'All' ? cells : cells.filter((c) => c.section === selectedSection);

  const handleCopyAll = async () => {
    const script = buildPlainPythonScript(dataset.fileName, dataset.schemaKind);
    const ok = await copyToClipboard(script);
    if (ok) {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    }
  };

  let codeCounter = 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        kicker={`Executable Deliverable · ${codeCellCount} code cells · ${markdownCellCount} markdown cells · nbformat 4.5`}
        title="Python Notebook (.ipynb)"
        description="Complete, error-free Jupyter Notebook built with Python 3, Pandas, NumPy, Matplotlib, and Seaborn. Because Pandas is unavailable inside this browser/Node runtime, download this file to execute real Pandas operations in JupyterLab, VS Code, or Google Colab."
        actions={
          <>
            <button
              type="button"
              onClick={handleCopyAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0"
            >
              {copiedAll ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              {copiedAll ? 'Copied All' : 'Copy Python'}
            </button>
            <button
              type="button"
              onClick={onDownloadRawCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#0F2D59] bg-white border border-[#0F2D59] hover:bg-[#E8F0F8] rounded-md whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download CSV
            </button>
            <button
              type="button"
              onClick={onDownloadNotebook}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download .ipynb
            </button>
          </>
        }
      />

      {/* Quick setup note */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-[14.5px] font-semibold text-slate-900">How to Run End-to-End</h2>
          <p className="text-[13px] text-slate-600 leading-relaxed">
            Place <code className="font-mono text-[12px] text-[#0F2D59]">{dataset.fileName}</code> in the same
            folder as <code className="font-mono text-[12px] text-[#0F2D59]">titanic_eda_interncircle_project01.ipynb</code>{' '}
            (or open directly in Google Colab — it automatically falls back to{' '}
            <code className="font-mono text-[12px]">sns.load_dataset(&quot;titanic&quot;)</code>).
          </p>
        </div>
        <div className="font-mono text-[12px] bg-slate-100 text-slate-800 px-3.5 py-2 rounded-md whitespace-nowrap overflow-x-auto shrink-0">
          pip install pandas numpy matplotlib seaborn jupyter
        </div>
      </section>

      {/* Section filter bar */}
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter notebook sections">
        {sections.map((sec) => (
          <button
            key={sec}
            type="button"
            role="tab"
            aria-selected={selectedSection === sec}
            onClick={() => setSelectedSection(sec)}
            className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedSection === sec
                ? 'bg-[#0F2D59] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            {sec}
          </button>
        ))}
      </div>

      {/* Notebook cells */}
      <div className="space-y-4">
        {visibleCells.map((cell) => {
          if (cell.cell_type === 'code') {
            codeCounter += 1;
            const globalIndex = cells
              .slice(0, cells.findIndex((c) => c.id === cell.id) + 1)
              .filter((c) => c.cell_type === 'code').length;
            return (
              <div key={cell.id} className="space-y-1">
                <CodeBlock
                  code={cell.source}
                  label={`In [${globalIndex}]:  ${cell.section}`}
                />
              </div>
            );
          }

          return (
            <section
              key={cell.id}
              className="bg-white border border-slate-200 rounded-lg px-5 md:px-7 py-5"
            >
              <p className="text-[11.5px] font-mono text-slate-400 mb-2">Markdown · {cell.section}</p>
              <div className="max-w-3xl">{renderMarkdownCell(cell.source)}</div>
            </section>
          );
        })}
        {codeCounter === 0 && visibleCells.length === 0 ? (
          <p className="text-sm text-slate-500">No cells in this section.</p>
        ) : null}
      </div>
    </div>
  );
}

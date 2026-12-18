import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyToClipboard } from '../../lib/stats';

interface CodeBlockProps {
  code: string;
  label?: string;
  compact?: boolean;
}

export function CodeBlock({ code, label = 'Python (Pandas equivalent)', compact = false }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-950 text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-4 py-2 border-b border-slate-800 bg-[#0A1D37]">
        <span className="text-xs font-medium text-slate-300 truncate">{label}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:text-white rounded hover:bg-white/10 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre
        className={`font-mono text-[12.5px] leading-relaxed overflow-x-auto text-slate-100 ${
          compact ? 'px-4 py-3' : 'px-4 py-3.5'
        }`}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

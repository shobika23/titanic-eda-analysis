import type { CellValue } from '../types/eda';

const MISSING_TOKENS = new Set(['', 'null', 'none', 'nan', 'na', 'n/a', 'undefined']);

export function isMissing(value: CellValue | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'number') return Number.isNaN(value) || !Number.isFinite(value);
  if (typeof value === 'string') return MISSING_TOKENS.has(value.trim().toLowerCase());
  return false;
}

export function normalizeCell(raw: unknown): CellValue {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw === 'boolean') return raw;
  const trimmed = String(raw).trim();
  if (MISSING_TOKENS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

export function toNumber(value: CellValue | undefined): number | null {
  if (isMissing(value)) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  const cleaned = String(value).trim().replace(/,/g, '');
  if (cleaned === '') return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toBoolean(value: CellValue | undefined): boolean | null {
  if (isMissing(value)) return null;
  if (typeof value === 'boolean') return value;
  const s = String(value).trim().toLowerCase();
  if (s === 'true' || s === 'yes' || s === '1') return true;
  if (s === 'false' || s === 'no' || s === '0') return false;
  return null;
}

export function toSurvival(value: CellValue | undefined): 0 | 1 | null {
  if (isMissing(value)) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  const n = toNumber(value);
  if (n === 1) return 1;
  if (n === 0) return 0;
  const s = String(value).trim().toLowerCase();
  if (s === 'yes' || s === 'survived' || s === 'true') return 1;
  if (s === 'no' || s === 'died' || s === 'perished' || s === 'false') return 0;
  return null;
}

export function normalizeSex(value: CellValue | undefined): string | null {
  if (isMissing(value)) return null;
  const s = String(value).trim().toLowerCase();
  if (s === 'f' || s === 'female' || s === 'woman') return 'female';
  if (s === 'm' || s === 'male' || s === 'man') return 'male';
  return s;
}

export function normalizePclass(value: CellValue | undefined): number | null {
  if (isMissing(value)) return null;
  const n = toNumber(value);
  if (n !== null && Number.isInteger(n)) return n;
  const s = String(value).trim().toLowerCase();
  if (s === 'first' || s === '1st' || s === 'class 1') return 1;
  if (s === 'second' || s === '2nd' || s === 'class 2') return 2;
  if (s === 'third' || s === '3rd' || s === 'class 3') return 3;
  return null;
}

export function normalizeEmbarkedCode(value: CellValue | undefined): string | null {
  if (isMissing(value)) return null;
  const s = String(value).trim().toLowerCase();
  if (s === 's' || s.startsWith('southampton')) return 'S';
  if (s === 'c' || s.startsWith('cherbourg')) return 'C';
  if (s === 'q' || s.startsWith('queenstown') || s.startsWith('cobh')) return 'Q';
  return String(value).trim().toUpperCase();
}

export function embarkedFullName(code: string): string {
  if (code === 'S') return 'Southampton';
  if (code === 'C') return 'Cherbourg';
  if (code === 'Q') return 'Queenstown';
  return code;
}

export function classLabel(pclass: number | string): string {
  const n = Number(pclass);
  if (n === 1) return '1st Class';
  if (n === 2) return '2nd Class';
  if (n === 3) return '3rd Class';
  return `Class ${pclass}`;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i];
  return sum / values.length;
}

/** Pandas-compatible linear interpolation quantile (q in [0, 1]). */
export function quantile(sorted: number[], q: number): number | null {
  if (sorted.length === 0) return null;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return quantile(sorted, 0.5);
}

/** Pandas-compatible sample standard deviation (ddof = 1). */
export function sampleStd(values: number[]): number | null {
  if (values.length <= 1) return values.length === 1 ? 0 : null;
  const avg = mean(values)!;
  let sqSum = 0;
  for (let i = 0; i < values.length; i += 1) {
    const diff = values[i] - avg;
    sqSum += diff * diff;
  }
  return Math.sqrt(sqSum / (values.length - 1));
}

export function computeMode(values: string[]): { value: string | null; counts: Array<{ label: string; count: number }> } {
  const map = new Map<string, number>();
  for (const v of values) {
    map.set(v, (map.get(v) ?? 0) + 1);
  }
  const counts = Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return {
    value: counts.length > 0 ? counts[0].label : null,
    counts,
  };
}

export function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return Math.round(value).toLocaleString('en-US');
}

export function formatNum(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `${value.toFixed(digits)}%`;
}

export function formatCurrency(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `£${value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function capitalize(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function downloadBlob(content: string | Blob, filename: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

import type {
  AgeGroupStat,
  AgeImputationEntry,
  AgeSexRow,
  CellValue,
  ClassFareStat,
  CleaningConfig,
  CleaningResult,
  ColumnInfo,
  ColumnMapping,
  CrossTabRow,
  DataRow,
  DtypeChange,
  EdaResults,
  EmbarkStat,
  Finding,
  GroupStat,
  HistogramBin,
  InspectionResult,
  NumericDescribe,
  ObjectDescribe,
  PandasDtype,
} from '../types/eda';
import { detectColumnMapping, roleForColumn } from './csvParser';
import {
  capitalize,
  classLabel,
  computeMode,
  embarkedFullName,
  formatCurrency,
  formatInt,
  formatNum,
  formatPct,
  isMissing,
  mean,
  median,
  normalizeEmbarkedCode,
  normalizePclass,
  normalizeSex,
  quantile,
  roundTo,
  sampleStd,
  toBoolean,
  toNumber,
  toSurvival,
} from './stats';

export const AGE_BINS: Array<{
  key: string;
  label: string;
  rangeLabel: string;
  min: number;
  max: number;
  includeMin: boolean;
}> = [
  { key: 'Child', label: 'Child', rangeLabel: '0–12 yrs', min: 0, max: 12, includeMin: true },
  { key: 'Teen', label: 'Teen', rangeLabel: '13–19 yrs', min: 12, max: 19, includeMin: false },
  { key: 'Adult', label: 'Adult', rangeLabel: '20–39 yrs', min: 19, max: 39, includeMin: false },
  { key: 'Middle-aged', label: 'Middle-aged', rangeLabel: '40–59 yrs', min: 39, max: 59, includeMin: false },
  { key: 'Senior', label: 'Senior', rangeLabel: '60+ yrs', min: 59, max: Infinity, includeMin: false },
];

/** Mirrors pandas.cut(age, bins=[0, 12, 19, 39, 59, 120], labels=..., right=True, include_lowest=True). */
export function assignAgeGroup(age: number | null): string {
  if (age === null || age < 0) return 'Missing';
  for (const bin of AGE_BINS) {
    const lowOk = bin.includeMin ? age >= bin.min : age > bin.min;
    const highOk = age <= bin.max;
    if (lowOk && highOk) return bin.key;
  }
  return 'Senior';
}

export function getRowSurvival(row: DataRow, mapping: ColumnMapping): 0 | 1 | null {
  if (mapping.survived) return toSurvival(row[mapping.survived]);
  if (mapping.alive) return toSurvival(row[mapping.alive]);
  return null;
}

export function getRowPclass(row: DataRow, mapping: ColumnMapping): number | null {
  if (mapping.pclass) {
    const n = normalizePclass(row[mapping.pclass]);
    if (n !== null) return n;
  }
  if (mapping.class_label) return normalizePclass(row[mapping.class_label]);
  return null;
}

export function getRowSex(row: DataRow, mapping: ColumnMapping): string | null {
  if (!mapping.sex) return null;
  return normalizeSex(row[mapping.sex]);
}

export function getRowAge(row: DataRow, mapping: ColumnMapping): number | null {
  if (!mapping.age) return null;
  return toNumber(row[mapping.age]);
}

export function getRowFare(row: DataRow, mapping: ColumnMapping): number | null {
  if (!mapping.fare) return null;
  return toNumber(row[mapping.fare]);
}

export function getRowEmbarked(row: DataRow, mapping: ColumnMapping): string | null {
  if (mapping.embarked) {
    const code = normalizeEmbarkedCode(row[mapping.embarked]);
    if (code) return code;
  }
  if (mapping.embark_town) return normalizeEmbarkedCode(row[mapping.embark_town]);
  return null;
}

export function getRowFamilySize(row: DataRow, mapping: ColumnMapping): number | null {
  if (!mapping.sibsp && !mapping.parch) return null;
  const sib = mapping.sibsp ? toNumber(row[mapping.sibsp]) : 0;
  const par = mapping.parch ? toNumber(row[mapping.parch]) : 0;
  if (sib === null && par === null) return null;
  return Math.max(1, Math.round((sib ?? 0) + (par ?? 0) + 1));
}

function inferColumnDtype(values: CellValue[], forcedDtype?: PandasDtype): PandasDtype {
  if (forcedDtype) return forcedDtype;
  const nonMissing = values.filter((v) => !isMissing(v));
  const hasMissing = nonMissing.length < values.length;
  if (nonMissing.length === 0) return 'object';

  const allBool = nonMissing.every((v) => {
    if (typeof v === 'boolean') return true;
    const s = String(v).trim().toLowerCase();
    return s === 'true' || s === 'false';
  });
  if (allBool && !hasMissing) return 'bool';

  let allNumeric = true;
  let allInteger = true;
  for (let i = 0; i < nonMissing.length; i += 1) {
    const n = toNumber(nonMissing[i]);
    if (n === null) {
      allNumeric = false;
      break;
    }
    const rawStr = String(nonMissing[i]).trim();
    if (!Number.isInteger(n) || rawStr.includes('.')) {
      allInteger = false;
    }
  }

  if (allNumeric) {
    // In Pandas (NumPy-backed), integer columns with NaN upcast to float64.
    if (allInteger && !hasMissing) return 'int64';
    return 'float64';
  }

  return 'object';
}

function canonicalRowSignature(headers: string[], row: DataRow): string {
  const parts: string[] = new Array(headers.length);
  for (let i = 0; i < headers.length; i += 1) {
    const v = row[headers[i]];
    if (isMissing(v)) {
      parts[i] = '__NULL__';
    } else if (typeof v === 'number') {
      parts[i] = `N:${v}`;
    } else if (typeof v === 'boolean') {
      parts[i] = `B:${v}`;
    } else {
      const s = String(v).trim();
      const n = toNumber(s);
      if (n !== null && !/^0\d+/.test(s) && s !== '') {
        parts[i] = `N:${n}`;
      } else if (s.toLowerCase() === 'true' || s.toLowerCase() === 'false') {
        parts[i] = `B:${s.toLowerCase()}`;
      } else {
        parts[i] = `S:${s}`;
      }
    }
  }
  return JSON.stringify(parts);
}

export function findDuplicateIndices(headers: string[], rows: DataRow[]): number[] {
  const seen = new Set<string>();
  const duplicates: number[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const sig = canonicalRowSignature(headers, rows[i]);
    if (seen.has(sig)) {
      duplicates.push(i);
    } else {
      seen.add(sig);
    }
  }
  return duplicates;
}

export function computeInspection(
  headers: string[],
  rows: DataRow[],
  mapping: ColumnMapping,
  dtypeOverrides?: Record<string, PandasDtype>,
): InspectionResult {
  const rowCount = rows.length;
  const colCount = headers.length;
  const totalCells = rowCount * colCount;
  const columns: ColumnInfo[] = [];
  const numericDescribe: NumericDescribe[] = [];
  const objectDescribe: ObjectDescribe[] = [];
  const dtypeCounts: Record<PandasDtype, number> = {
    int64: 0,
    float64: 0,
    bool: 0,
    object: 0,
    category: 0,
  };

  let totalMissingCells = 0;
  let estimatedBytes = 132; // Pandas RangeIndex overhead

  for (let c = 0; c < headers.length; c += 1) {
    const name = headers[c];
    const values = rows.map((r) => r[name] ?? null);
    const dtype = inferColumnDtype(values, dtypeOverrides?.[name]);
    dtypeCounts[dtype] += 1;

    let nonNull = 0;
    let missing = 0;
    const uniqueSet = new Set<string>();
    const numericVals: number[] = [];
    const stringVals: string[] = [];
    let sample = '—';

    for (let i = 0; i < values.length; i += 1) {
      const v = values[i];
      if (isMissing(v)) {
        missing += 1;
      } else {
        nonNull += 1;
        const strVal = String(v).trim();
        uniqueSet.add(strVal);
        if (sample === '—') sample = strVal.length > 28 ? `${strVal.slice(0, 27)}…` : strVal;
        if (dtype === 'int64' || dtype === 'float64') {
          const n = toNumber(v);
          if (n !== null) numericVals.push(n);
        } else {
          stringVals.push(strVal);
        }
      }
    }

    totalMissingCells += missing;
    if (dtype === 'int64' || dtype === 'float64') estimatedBytes += rowCount * 8;
    else if (dtype === 'bool') estimatedBytes += rowCount;
    else if (dtype === 'category') estimatedBytes += rowCount + uniqueSet.size * 56;
    else estimatedBytes += rowCount * 8;

    columns.push({
      index: c,
      name,
      dtype,
      nonNull,
      missing,
      missingPct: rowCount > 0 ? (missing / rowCount) * 100 : 0,
      unique: uniqueSet.size,
      sample,
      role: roleForColumn(name, mapping),
    });

    if ((dtype === 'int64' || dtype === 'float64') && numericVals.length > 0) {
      const sorted = [...numericVals].sort((a, b) => a - b);
      numericDescribe.push({
        column: name,
        count: numericVals.length,
        mean: mean(numericVals)!,
        std: sampleStd(numericVals) ?? 0,
        min: sorted[0],
        q25: quantile(sorted, 0.25)!,
        q50: quantile(sorted, 0.5)!,
        q75: quantile(sorted, 0.75)!,
        max: sorted[sorted.length - 1],
      });
    } else if (stringVals.length > 0) {
      const modeRes = computeMode(stringVals);
      objectDescribe.push({
        column: name,
        count: stringVals.length,
        unique: uniqueSet.size,
        top: modeRes.value ?? '—',
        freq: modeRes.counts[0]?.count ?? 0,
      });
    }
  }

  const missingSummary = columns
    .map((col) => ({
      column: col.name,
      missing: col.missing,
      missingPct: col.missingPct,
      nonNull: col.nonNull,
    }))
    .sort((a, b) => b.missing - a.missing || a.column.localeCompare(b.column));

  const duplicateIndices = findDuplicateIndices(headers, rows);
  const duplicateCount = duplicateIndices.length;

  return {
    rows: rowCount,
    cols: colCount,
    totalCells,
    totalMissingCells,
    completenessPct: totalCells > 0 ? ((totalCells - totalMissingCells) / totalCells) * 100 : 100,
    columns,
    numericDescribe,
    objectDescribe,
    missingSummary,
    duplicateIndices,
    duplicateCount,
    duplicatePct: rowCount > 0 ? (duplicateCount / rowCount) * 100 : 0,
    dtypeCounts,
    estimatedMemoryKb: roundTo(estimatedBytes / 1024, 1),
  };
}

export function cleanDataset(
  rawHeaders: string[],
  rawRows: DataRow[],
  rawMapping: ColumnMapping,
  config: CleaningConfig,
): CleaningResult {
  const before = computeInspection(rawHeaders, rawRows, rawMapping);
  let headers = [...rawHeaders];
  let rows: DataRow[] = rawRows.map((r) => ({ ...r }));
  const dtypeOverrides: Record<string, PandasDtype> = {};

  // Step 2: Impute Age with median grouped by (Pclass, Sex).
  const ageCol = rawMapping.age;
  const ageImputationMatrix: AgeImputationEntry[] = [];
  let ageOverallMedian: number | null = null;
  let ageFilledTotal = 0;

  if (ageCol) {
    const allAges: number[] = [];
    const groupAges = new Map<string, number[]>();
    const groupMissing = new Map<string, number>();

    for (const row of rows) {
      const age = toNumber(row[ageCol]);
      const pclassVal = getRowPclass(row, rawMapping);
      const sexVal = getRowSex(row, rawMapping);
      const pKey = pclassVal !== null ? String(pclassVal) : 'Unknown';
      const sKey = sexVal ?? 'unknown';
      const gk = `${pKey}||${sKey}`;

      if (age !== null) {
        allAges.push(age);
        const list = groupAges.get(gk) ?? [];
        list.push(age);
        groupAges.set(gk, list);
      } else {
        groupMissing.set(gk, (groupMissing.get(gk) ?? 0) + 1);
      }
    }

    ageOverallMedian = median(allAges);
    const allKeys = Array.from(new Set([...groupAges.keys(), ...groupMissing.keys()])).sort((a, b) =>
      a.localeCompare(b),
    );
    const lookupMedian = new Map<string, { value: number | null; fallback: boolean }>();

    for (const gk of allKeys) {
      const [pKey, sKey] = gk.split('||');
      const vals = groupAges.get(gk) ?? [];
      const grpMed = median(vals);
      const usedFallback = grpMed === null && ageOverallMedian !== null;
      const chosen = grpMed ?? ageOverallMedian;
      lookupMedian.set(gk, { value: chosen, fallback: usedFallback });
      ageImputationMatrix.push({
        pclass: pKey === 'Unknown' ? 'Unknown' : classLabel(pKey),
        sex: capitalize(sKey),
        median: chosen !== null ? roundTo(chosen, 2) : null,
        observedCount: vals.length,
        filledCount: config.imputeAge ? (groupMissing.get(gk) ?? 0) : 0,
        usedFallback,
      });
    }

    if (config.imputeAge) {
      for (const row of rows) {
        if (isMissing(row[ageCol]) || toNumber(row[ageCol]) === null) {
          const pclassVal = getRowPclass(row, rawMapping);
          const sexVal = getRowSex(row, rawMapping);
          const gk = `${pclassVal !== null ? String(pclassVal) : 'Unknown'}||${sexVal ?? 'unknown'}`;
          const chosen = lookupMedian.get(gk)?.value ?? ageOverallMedian;
          if (chosen !== null) {
            row[ageCol] = roundTo(chosen, 2);
            ageFilledTotal += 1;
          }
        }
      }
    }
  }

  // Step 3: Impute Embarked (and matching embark_town if present) with mode.
  const embarkedCol = rawMapping.embarked;
  const embarkTownCol = rawMapping.embark_town;
  let embarkedMode: string | null = null;
  let embarkedCounts: Array<{ label: string; count: number }> = [];
  let embarkedFilledTotal = 0;
  let embarkTownFilledTotal = 0;

  if (embarkedCol) {
    const vals = rows
      .map((r) => normalizeEmbarkedCode(r[embarkedCol]))
      .filter((v): v is string => v !== null);
    const modeRes = computeMode(vals);
    embarkedMode = modeRes.value;
    embarkedCounts = modeRes.counts;

    if (config.imputeEmbarked && embarkedMode) {
      for (const row of rows) {
        if (isMissing(row[embarkedCol])) {
          row[embarkedCol] = embarkedMode;
          embarkedFilledTotal += 1;
        }
      }
      if (embarkTownCol) {
        const townMode = embarkedFullName(embarkedMode);
        for (const row of rows) {
          if (isMissing(row[embarkTownCol])) {
            row[embarkTownCol] = townMode;
            embarkTownFilledTotal += 1;
          }
        }
      }
    }
  } else if (embarkTownCol) {
    const vals = rows
      .map((r) => (isMissing(r[embarkTownCol]) ? null : String(r[embarkTownCol]).trim()))
      .filter((v): v is string => v !== null);
    const modeRes = computeMode(vals);
    embarkedMode = modeRes.value;
    embarkedCounts = modeRes.counts;

    if (config.imputeEmbarked && embarkedMode) {
      for (const row of rows) {
        if (isMissing(row[embarkTownCol])) {
          row[embarkTownCol] = embarkedMode;
          embarkTownFilledTotal += 1;
        }
      }
    }
  }

  // Step 4: Drop Deck (or high-missingness Cabin when Deck is absent, e.g. Kaggle schema).
  let droppedColumn: string | null = null;
  let droppedColumnMissing = 0;
  let droppedColumnMissingPct = 0;
  let droppedReason: string | null = null;

  const candidateDrop =
    rawMapping.deck ??
    (() => {
      if (!rawMapping.cabin) return null;
      const info = before.columns.find((c) => c.name === rawMapping.cabin);
      return info && info.missingPct >= 50 ? rawMapping.cabin : null;
    })();

  if (candidateDrop) {
    const info = before.columns.find((c) => c.name === candidateDrop);
    droppedColumnMissing = info?.missing ?? 0;
    droppedColumnMissingPct = info?.missingPct ?? 0;
    if (config.dropDeck) {
      droppedColumn = candidateDrop;
      headers = headers.filter((h) => h !== candidateDrop);
      for (const row of rows) {
        delete row[candidateDrop];
      }
      droppedReason =
        candidateDrop === rawMapping.deck
          ? `Dropped because ${formatPct(droppedColumnMissingPct, 1)} of entries (${formatInt(droppedColumnMissing)} of ${formatInt(before.rows)}) were missing — imputing a sparse deck label would introduce heavy noise, while dropping rows would discard most passengers.`
          : `No dedicated Deck column existed; dropped ${candidateDrop} (the source of Deck letters) because ${formatPct(droppedColumnMissingPct, 1)} of entries (${formatInt(droppedColumnMissing)} of ${formatInt(before.rows)}) were missing.`;
    }
  }

  // Step 5: Check duplicate records (default: report without removing blindly).
  const dupIndices = findDuplicateIndices(headers, rows);
  const duplicatesFound = dupIndices.length;
  let duplicatesRemoved = 0;

  if (config.removeDuplicates && duplicatesFound > 0) {
    const dupSet = new Set(dupIndices);
    rows = rows.filter((_, idx) => !dupSet.has(idx));
    duplicatesRemoved = duplicatesFound;
  }

  // Step 6: Check and correct column data types.
  const dtypeChanges: DtypeChange[] = [];
  if (config.standardizeTypes) {
    for (const h of headers) {
      const beforeCol = before.columns.find((c) => c.name === h);
      const beforeType = beforeCol?.dtype ?? 'object';

      if (h === rawMapping.sex) {
        for (const row of rows) {
          if (!isMissing(row[h])) row[h] = normalizeSex(row[h]) ?? String(row[h]).trim().toLowerCase();
        }
        dtypeOverrides[h] = 'category';
        if (beforeType !== 'category') {
          dtypeChanges.push({
            column: h,
            before: beforeType,
            after: 'category',
            reason: 'Normalized lowercase labels and stored as compact low-cardinality category.',
          });
        }
      } else if (h === rawMapping.embarked) {
        for (const row of rows) {
          if (!isMissing(row[h])) row[h] = normalizeEmbarkedCode(row[h]) ?? String(row[h]).trim();
        }
        dtypeOverrides[h] = 'category';
        if (beforeType !== 'category') {
          dtypeChanges.push({
            column: h,
            before: beforeType,
            after: 'category',
            reason: 'Standardized port codes (S, C, Q) as categorical values.',
          });
        }
      } else if (h === rawMapping.class_label || h === rawMapping.embark_town || h.toLowerCase() === 'who') {
        for (const row of rows) {
          if (!isMissing(row[h])) row[h] = String(row[h]).trim();
        }
        dtypeOverrides[h] = 'category';
        if (beforeType !== 'category') {
          dtypeChanges.push({
            column: h,
            before: beforeType,
            after: 'category',
            reason: 'Low-cardinality nominal/ordinal text label converted to category.',
          });
        }
      } else if (h === rawMapping.survived) {
        let allValid = true;
        for (const row of rows) {
          const s = toSurvival(row[h]);
          if (s === null) allValid = false;
          else row[h] = s;
        }
        const target: PandasDtype = allValid ? 'int64' : 'float64';
        dtypeOverrides[h] = target;
        if (beforeType !== target) {
          dtypeChanges.push({
            column: h,
            before: beforeType,
            after: target,
            reason: 'Binary outcome encoded cleanly as integer 0 / 1.',
          });
        }
      } else if (h === rawMapping.pclass) {
        let allValid = true;
        for (const row of rows) {
          const p = normalizePclass(row[h]);
          if (p === null) allValid = false;
          else row[h] = p;
        }
        const target: PandasDtype = allValid ? 'int64' : 'float64';
        dtypeOverrides[h] = target;
        if (beforeType !== target) {
          dtypeChanges.push({
            column: h,
            before: beforeType,
            after: target,
            reason: 'Ordinal passenger class standardized to numeric 1, 2, 3.',
          });
        }
      } else if (h === rawMapping.age || h === rawMapping.fare) {
        for (const row of rows) {
          const n = toNumber(row[h]);
          if (n !== null) row[h] = n;
        }
        dtypeOverrides[h] = 'float64';
        if (beforeType !== 'float64') {
          dtypeChanges.push({
            column: h,
            before: beforeType,
            after: 'float64',
            reason: 'Continuous measurement parsed strictly as floating-point number.',
          });
        }
      } else if (h === rawMapping.sibsp || h === rawMapping.parch || h === rawMapping.passenger_id) {
        let allInt = true;
        for (const row of rows) {
          const n = toNumber(row[h]);
          if (n === null || !Number.isInteger(n)) allInt = false;
          else row[h] = n;
        }
        const target: PandasDtype = allInt ? 'int64' : 'float64';
        dtypeOverrides[h] = target;
        if (beforeType !== target) {
          dtypeChanges.push({
            column: h,
            before: beforeType,
            after: target,
            reason: 'Discrete count/identifier stored as integer.',
          });
        }
      } else if (beforeType === 'bool') {
        for (const row of rows) {
          const b = toBoolean(row[h]);
          if (b !== null) row[h] = b;
        }
      }
    }
  }

  const mapping = detectColumnMapping(headers);
  const after = computeInspection(headers, rows, mapping, dtypeOverrides);

  return {
    headers,
    rows,
    mapping,
    before,
    after,
    ageColumn: ageCol,
    ageOverallMedian: ageOverallMedian !== null ? roundTo(ageOverallMedian, 2) : null,
    ageImputationMatrix,
    ageFilledTotal,
    embarkedColumn: embarkedCol ?? embarkTownCol,
    embarkedMode,
    embarkedCounts,
    embarkedFilledTotal,
    embarkTownFilledTotal,
    droppedColumn,
    droppedColumnMissing,
    droppedColumnMissingPct,
    droppedReason,
    duplicatesFound,
    duplicatesRemoved,
    dtypeChanges,
    anyStepEnabled:
      config.imputeAge ||
      config.imputeEmbarked ||
      config.dropDeck ||
      config.removeDuplicates ||
      config.standardizeTypes,
  };
}

function buildGroupStats(
  items: Array<{ key: string; label: string; survived: 0 | 1 }>,
  order?: string[],
): GroupStat[] {
  const totalAll = items.length;
  const map = new Map<string, { label: string; total: number; survived: number }>();

  for (const item of items) {
    const existing = map.get(item.key);
    if (existing) {
      existing.total += 1;
      existing.survived += item.survived;
    } else {
      map.set(item.key, { label: item.label, total: 1, survived: item.survived });
    }
  }

  const stats: GroupStat[] = Array.from(map.entries()).map(([key, v]) => ({
    key,
    label: v.label,
    total: v.total,
    survived: v.survived,
    nonSurvived: v.total - v.survived,
    survivalRate: v.total > 0 ? roundTo((v.survived / v.total) * 100, 1) : 0,
    sharePct: totalAll > 0 ? roundTo((v.total / totalAll) * 100, 1) : 0,
  }));

  if (order) {
    const rank = new Map(order.map((k, i) => [k, i]));
    stats.sort((a, b) => (rank.get(a.key) ?? 999) - (rank.get(b.key) ?? 999));
  } else {
    stats.sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
  }
  return stats;
}

function buildHistogram(
  records: Array<{ value: number; survived: 0 | 1 | null }>,
  edges: number[],
  formatLabel: (start: number, end: number, isLast: boolean) => string,
): HistogramBin[] {
  const bins: HistogramBin[] = [];
  for (let i = 0; i < edges.length - 1; i += 1) {
    const start = edges[i];
    const end = edges[i + 1];
    bins.push({
      label: formatLabel(start, end, i === edges.length - 2),
      start,
      end,
      survived: 0,
      nonSurvived: 0,
      total: 0,
    });
  }
  for (const rec of records) {
    for (let i = 0; i < bins.length; i += 1) {
      const bin = bins[i];
      const isLast = i === bins.length - 1;
      if (rec.value >= bin.start && (isLast ? rec.value <= bin.end : rec.value < bin.end)) {
        bin.total += 1;
        if (rec.survived === 1) bin.survived += 1;
        else if (rec.survived === 0) bin.nonSurvived += 1;
        break;
      }
    }
  }
  return bins;
}

export function computeEda(rows: DataRow[], mapping: ColumnMapping): EdaResults {
  const total = rows.length;
  let survivors = 0;
  let nonSurvivors = 0;
  let unknownSurvived = 0;

  const genderItems: Array<{ key: string; label: string; survived: 0 | 1 }> = [];
  const classItems: Array<{ key: string; label: string; survived: 0 | 1 }> = [];
  const ageGroupBucket = new Map<string, { ages: number[]; total: number; survived: number }>();
  const familyItems: Array<{ key: string; label: string; survived: 0 | 1 }> = [];
  const aloneItems: Array<{ key: string; label: string; survived: 0 | 1 }> = [];
  const embarkBucket = new Map<string, { total: number; survived: number; firstClass: number; withClass: number; fares: number[] }>();

  const allAgeRecords: Array<{ value: number; survived: 0 | 1 | null }> = [];
  const survivorAges: number[] = [];
  const nonSurvivorAges: number[] = [];

  const allFareRecords: Array<{ value: number; survived: 0 | 1 | null }> = [];
  let fareZeroCount = 0;
  const fareByClassMap = new Map<number, number[]>();

  const sexClassMap = new Map<string, { survived: number; total: number }>();
  const ageSexMap = new Map<string, { survived: number; total: number }>();

  for (const row of rows) {
    const surv = getRowSurvival(row, mapping);
    if (surv === 1) survivors += 1;
    else if (surv === 0) nonSurvivors += 1;
    else unknownSurvived += 1;

    const sex = getRowSex(row, mapping);
    const pclass = getRowPclass(row, mapping);
    const age = getRowAge(row, mapping);
    const fare = getRowFare(row, mapping);
    const embarked = getRowEmbarked(row, mapping);
    const fam = getRowFamilySize(row, mapping);

    if (age !== null && age >= 0) {
      allAgeRecords.push({ value: age, survived: surv });
      if (surv === 1) survivorAges.push(age);
      else if (surv === 0) nonSurvivorAges.push(age);
    }

    if (fare !== null && fare >= 0) {
      allFareRecords.push({ value: fare, survived: surv });
      if (fare === 0) fareZeroCount += 1;
      if (pclass !== null) {
        const list = fareByClassMap.get(pclass) ?? [];
        list.push(fare);
        fareByClassMap.set(pclass, list);
      }
    }

    if (surv !== null) {
      if (sex) {
        genderItems.push({ key: sex, label: capitalize(sex), survived: surv });
      }
      if (pclass !== null) {
        classItems.push({ key: String(pclass), label: classLabel(pclass), survived: surv });
      }
      if (mapping.age) {
        const grp = assignAgeGroup(age);
        const existing = ageGroupBucket.get(grp) ?? { ages: [], total: 0, survived: 0 };
        existing.total += 1;
        existing.survived += surv;
        if (age !== null) existing.ages.push(age);
        ageGroupBucket.set(grp, existing);

        if (sex && (sex === 'female' || sex === 'male') && grp !== 'Missing') {
          const ask = `${grp}||${sex}`;
          const prev = ageSexMap.get(ask) ?? { survived: 0, total: 0 };
          prev.total += 1;
          prev.survived += surv;
          ageSexMap.set(ask, prev);
        }
      }
      if (fam !== null) {
        const fKey = fam >= 7 ? '7+' : String(fam);
        const fLabel = fam === 1 ? '1 (Alone)' : fam >= 7 ? '7+' : String(fam);
        familyItems.push({ key: fKey, label: fLabel, survived: surv });
        aloneItems.push({
          key: fam === 1 ? 'alone' : 'family',
          label: fam === 1 ? 'Traveling Alone' : 'With Family',
          survived: surv,
        });
      }
      if (embarked) {
        const eb = embarkBucket.get(embarked) ?? {
          total: 0,
          survived: 0,
          firstClass: 0,
          withClass: 0,
          fares: [],
        };
        eb.total += 1;
        eb.survived += surv;
        if (pclass !== null) {
          eb.withClass += 1;
          if (pclass === 1) eb.firstClass += 1;
        }
        if (fare !== null && fare >= 0) eb.fares.push(fare);
        embarkBucket.set(embarked, eb);
      }
      if (pclass !== null && sex) {
        const sck = `${pclass}||${sex}`;
        const prev = sexClassMap.get(sck) ?? { survived: 0, total: 0 };
        prev.total += 1;
        prev.survived += surv;
        sexClassMap.set(sck, prev);
      }
    }
  }

  const withSurvival = survivors + nonSurvivors;
  const survivalRate = withSurvival > 0 ? roundTo((survivors / withSurvival) * 100, 1) : 0;
  const nonSurvivalRate = withSurvival > 0 ? roundTo((nonSurvivors / withSurvival) * 100, 1) : 0;

  const byGender = buildGroupStats(genderItems, ['female', 'male']);
  const byClass = buildGroupStats(classItems, ['1', '2', '3']);
  const byFamilySize = buildGroupStats(familyItems, ['1', '2', '3', '4', '5', '6', '7+']);
  const byAlone = buildGroupStats(aloneItems, ['family', 'alone']);

  const totalAgeWithSurv = Array.from(ageGroupBucket.values()).reduce((acc, v) => acc + v.total, 0);
  const byAgeGroup: AgeGroupStat[] = [];
  for (const bin of AGE_BINS) {
    const v = ageGroupBucket.get(bin.key);
    const cnt = v?.total ?? 0;
    const srv = v?.survived ?? 0;
    byAgeGroup.push({
      key: bin.key,
      label: bin.label,
      rangeLabel: bin.rangeLabel,
      total: cnt,
      survived: srv,
      nonSurvived: cnt - srv,
      survivalRate: cnt > 0 ? roundTo((srv / cnt) * 100, 1) : 0,
      sharePct: totalAgeWithSurv > 0 ? roundTo((cnt / totalAgeWithSurv) * 100, 1) : 0,
      medianAge: v && v.ages.length > 0 ? roundTo(median(v.ages)!, 1) : null,
    });
  }
  const missingAgeBucket = ageGroupBucket.get('Missing');
  if (missingAgeBucket && missingAgeBucket.total > 0) {
    byAgeGroup.push({
      key: 'Missing',
      label: 'Missing',
      rangeLabel: 'Null age',
      total: missingAgeBucket.total,
      survived: missingAgeBucket.survived,
      nonSurvived: missingAgeBucket.total - missingAgeBucket.survived,
      survivalRate: roundTo((missingAgeBucket.survived / missingAgeBucket.total) * 100, 1),
      sharePct: totalAgeWithSurv > 0 ? roundTo((missingAgeBucket.total / totalAgeWithSurv) * 100, 1) : 0,
      medianAge: null,
    });
  }

  const totalEmbarkWithSurv = Array.from(embarkBucket.values()).reduce((acc, v) => acc + v.total, 0);
  const embarkOrder = new Map([
    ['C', 0],
    ['Q', 1],
    ['S', 2],
  ]);
  const byEmbarked: EmbarkStat[] = Array.from(embarkBucket.entries())
    .map(([code, v]) => ({
      key: code,
      code,
      label: `${embarkedFullName(code)} (${code})`,
      total: v.total,
      survived: v.survived,
      nonSurvived: v.total - v.survived,
      survivalRate: v.total > 0 ? roundTo((v.survived / v.total) * 100, 1) : 0,
      sharePct: totalEmbarkWithSurv > 0 ? roundTo((v.total / totalEmbarkWithSurv) * 100, 1) : 0,
      firstClassPct: v.withClass > 0 ? roundTo((v.firstClass / v.withClass) * 100, 1) : null,
      medianFare: v.fares.length > 0 ? roundTo(median(v.fares)!, 2) : null,
    }))
    .sort((a, b) => (embarkOrder.get(a.code) ?? 99) - (embarkOrder.get(b.code) ?? 99));

  // Age histogram & summary
  const ageValues = allAgeRecords.map((r) => r.value);
  const maxAge = ageValues.length > 0 ? Math.max(...ageValues) : 80;
  const ageTopEdge = Math.max(80, Math.ceil(maxAge / 5) * 5);
  const ageEdges: number[] = [];
  for (let e = 0; e <= ageTopEdge; e += 5) ageEdges.push(e);
  const ageHistogram = buildHistogram(allAgeRecords, ageEdges, (s, e) => `${s}–${e}`);

  // Fare histograms & summary
  const fareValues = allFareRecords.map((r) => r.value);
  const fareSorted = [...fareValues].sort((a, b) => a - b);
  const maxFare = fareSorted.length > 0 ? fareSorted[fareSorted.length - 1] : 520;
  const fareStep = maxFare > 300 ? 40 : maxFare > 150 ? 20 : 10;
  const fareTopEdge = Math.max(fareStep * 5, Math.ceil(maxFare / fareStep) * fareStep);
  const fareFullEdges: number[] = [];
  for (let e = 0; e <= fareTopEdge; e += fareStep) fareFullEdges.push(e);
  const fareHistogramFull = buildHistogram(allFareRecords, fareFullEdges, (s, e) => `£${s}–${e}`);

  const fareFocusedEdges = [0, 10, 20, 30, 40, 50, 60, 75, 90, 110, 130, 150];
  const fareOutlierCount = allFareRecords.filter((r) => r.value > 150).length;
  const fareHistogramFocused = buildHistogram(
    allFareRecords.filter((r) => r.value <= 150),
    fareFocusedEdges,
    (s, e) => `£${s}–${e}`,
  );

  const fareByClass: ClassFareStat[] = Array.from(fareByClassMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([pc, vals]) => ({
      label: classLabel(pc),
      count: vals.length,
      mean: mean(vals) !== null ? roundTo(mean(vals)!, 2) : null,
      median: median(vals) !== null ? roundTo(median(vals)!, 2) : null,
    }));

  // Cross-tabs
  const classKeys = Array.from(new Set(classItems.map((i) => Number(i.key)))).sort((a, b) => a - b);
  const genderByClass: CrossTabRow[] = classKeys.map((pc) => {
    const f = sexClassMap.get(`${pc}||female`) ?? { survived: 0, total: 0 };
    const m = sexClassMap.get(`${pc}||male`) ?? { survived: 0, total: 0 };
    return {
      pclass: classLabel(pc),
      femaleRate: f.total > 0 ? roundTo((f.survived / f.total) * 100, 1) : null,
      femaleSurvived: f.survived,
      femaleTotal: f.total,
      maleRate: m.total > 0 ? roundTo((m.survived / m.total) * 100, 1) : null,
      maleSurvived: m.survived,
      maleTotal: m.total,
    };
  });

  const ageGroupByGender: AgeSexRow[] = AGE_BINS.map((bin) => {
    const f = ageSexMap.get(`${bin.key}||female`) ?? { survived: 0, total: 0 };
    const m = ageSexMap.get(`${bin.key}||male`) ?? { survived: 0, total: 0 };
    return {
      group: bin.label,
      femaleRate: f.total > 0 ? roundTo((f.survived / f.total) * 100, 1) : null,
      femaleTotal: f.total,
      maleRate: m.total > 0 ? roundTo((m.survived / m.total) * 100, 1) : null,
      maleTotal: m.total,
    };
  });

  // Strongest & weakest sex x class subgroup
  const subgroupList: Array<{ label: string; rate: number; survived: number; total: number }> = [];
  for (const [k, v] of sexClassMap.entries()) {
    if (v.total >= 5) {
      const [pc, sx] = k.split('||');
      subgroupList.push({
        label: `${classLabel(pc)} ${capitalize(sx)}`,
        rate: roundTo((v.survived / v.total) * 100, 1),
        survived: v.survived,
        total: v.total,
      });
    }
  }
  subgroupList.sort((a, b) => b.rate - a.rate);
  const strongestSubgroup = subgroupList[0] ?? null;
  const weakestSubgroup = subgroupList.length > 1 ? subgroupList[subgroupList.length - 1] : null;

  const ageStats = {
    count: ageValues.length,
    mean: ageValues.length > 0 ? roundTo(mean(ageValues)!, 2) : null,
    median: ageValues.length > 0 ? roundTo(median(ageValues)!, 1) : null,
    std: ageValues.length > 1 ? roundTo(sampleStd(ageValues)!, 2) : null,
    min: ageValues.length > 0 ? roundTo(Math.min(...ageValues), 2) : null,
    max: ageValues.length > 0 ? roundTo(maxAge, 2) : null,
    survivorMean: survivorAges.length > 0 ? roundTo(mean(survivorAges)!, 2) : null,
    nonSurvivorMean: nonSurvivorAges.length > 0 ? roundTo(mean(nonSurvivorAges)!, 2) : null,
    survivorMedian: survivorAges.length > 0 ? roundTo(median(survivorAges)!, 1) : null,
    nonSurvivorMedian: nonSurvivorAges.length > 0 ? roundTo(median(nonSurvivorAges)!, 1) : null,
  };

  const fareStats = {
    count: fareValues.length,
    mean: fareValues.length > 0 ? roundTo(mean(fareValues)!, 2) : null,
    median: fareSorted.length > 0 ? roundTo(quantile(fareSorted, 0.5)!, 2) : null,
    q25: fareSorted.length > 0 ? roundTo(quantile(fareSorted, 0.25)!, 2) : null,
    q75: fareSorted.length > 0 ? roundTo(quantile(fareSorted, 0.75)!, 2) : null,
    min: fareSorted.length > 0 ? roundTo(fareSorted[0], 2) : null,
    max: fareSorted.length > 0 ? roundTo(maxFare, 2) : null,
    zeroCount: fareZeroCount,
    byClass: fareByClass,
  };

  const findings = buildFindings({
    withSurvival,
    byGender,
    byClass,
    byAgeGroup,
    ageStats,
    fareByClass,
  });

  return {
    total,
    withSurvival,
    survivors,
    nonSurvivors,
    unknownSurvived,
    survivalRate,
    nonSurvivalRate,
    byGender,
    byClass,
    byAgeGroup,
    byFamilySize,
    byAlone,
    byEmbarked,
    ageHistogram,
    ageStats,
    fareHistogramFull,
    fareHistogramFocused,
    fareOutlierCount,
    fareStats,
    genderByClass,
    ageGroupByGender,
    findings,
    strongestSubgroup,
    weakestSubgroup,
  };
}

function buildFindings(ctx: {
  withSurvival: number;
  byGender: GroupStat[];
  byClass: GroupStat[];
  byAgeGroup: AgeGroupStat[];
  ageStats: EdaResults['ageStats'];
  fareByClass: ClassFareStat[];
}): Finding[] {
  const { byGender, byClass, byAgeGroup, ageStats, fareByClass } = ctx;

  // Finding 1: Gender
  const female = byGender.find((g) => g.key === 'female');
  const male = byGender.find((g) => g.key === 'male');
  let genderFinding: Finding;
  if (female && male) {
    const exactFemale = (female.survived / female.total) * 100;
    const exactMale = (male.survived / male.total) * 100;
    const diff = roundTo(exactFemale - exactMale, 1);
    const absDiff = Math.abs(diff);
    const higher = exactFemale >= exactMale ? female : male;
    const lower = exactFemale >= exactMale ? male : female;
    const ratio = lower.survived > 0 ? (higher.survived / higher.total) / (lower.survived / lower.total) : null;
    const verdict =
      absDiff < 1
        ? 'Virtually equal survival rates'
        : diff > 0
          ? `Yes — ${formatPct(female.survivalRate, 1)} of women survived vs. ${formatPct(male.survivalRate, 1)} of men`
          : `No — ${formatPct(male.survivalRate, 1)} of men survived vs. ${formatPct(female.survivalRate, 1)} of women`;

    genderFinding = {
      id: 'gender',
      number: '01',
      question: 'Did women survive more often than men?',
      available: true,
      headlineResult: verdict,
      comparisonMetric: `${diff >= 0 ? '+' : '−'}${absDiff.toFixed(1)} pp`,
      comparisonSublabel: ratio ? `${higher.label} rate is ${ratio.toFixed(2)}× ${lower.label.toLowerCase()} rate` : 'Percentage-point difference',
      explanation:
        diff > 0
          ? `Out of ${formatInt(female.total)} female passengers, ${formatInt(female.survived)} survived (${formatPct(female.survivalRate, 1)}), compared with ${formatInt(male.survived)} of ${formatInt(male.total)} male passengers (${formatPct(male.survivalRate, 1)}). That ${absDiff.toFixed(1)} percentage-point advantage reflects the strong priority women received during lifeboat boarding.`
          : absDiff < 1
            ? `In this dataset, female survival (${formatInt(female.survived)}/${formatInt(female.total)}, ${formatPct(female.survivalRate, 1)}) and male survival (${formatInt(male.survived)}/${formatInt(male.total)}, ${formatPct(male.survivalRate, 1)}) are nearly identical.`
            : `In this dataset, male passengers survived at ${formatPct(male.survivalRate, 1)} (${formatInt(male.survived)}/${formatInt(male.total)}), exceeding female passengers at ${formatPct(female.survivalRate, 1)} (${formatInt(female.survived)}/${formatInt(female.total)}) by ${absDiff.toFixed(1)} percentage points.`,
      bars: [
        {
          label: 'Female',
          value: female.survivalRate,
          detail: `${formatInt(female.survived)} / ${formatInt(female.total)}`,
          primary: true,
        },
        {
          label: 'Male',
          value: male.survivalRate,
          detail: `${formatInt(male.survived)} / ${formatInt(male.total)}`,
        },
      ],
    };
  } else {
    genderFinding = {
      id: 'gender',
      number: '01',
      question: 'Did women survive more often than men?',
      available: false,
      headlineResult: 'Insufficient columns to compute',
      comparisonMetric: 'N/A',
      comparisonSublabel: 'Requires survived and sex columns',
      explanation: 'Upload a dataset containing both a survival outcome column and male/female gender values to calculate this finding.',
      bars: [],
    };
  }

  // Finding 2: Passenger Class
  const c1 = byClass.find((c) => c.key === '1');
  const c2 = byClass.find((c) => c.key === '2');
  const c3 = byClass.find((c) => c.key === '3');
  let classFinding: Finding;
  if (byClass.length >= 2) {
    const sorted = [...byClass].sort((a, b) => b.survivalRate - a.survivalRate);
    const top = sorted[0];
    const bottom = sorted[sorted.length - 1];
    const gap = roundTo(top.survivalRate - bottom.survivalRate, 1);
    const ratio = bottom.survivalRate > 0 ? top.survivalRate / bottom.survivalRate : null;
    const f1 = fareByClass.find((f) => f.label === '1st Class')?.median;
    const f3 = fareByClass.find((f) => f.label === '3rd Class')?.median;
    const fareNote =
      f1 !== null && f1 !== undefined && f3 !== null && f3 !== undefined
        ? ` Higher-class tickets also carried a much higher median fare (${formatCurrency(f1)} in 1st Class vs. ${formatCurrency(f3)} in 3rd Class), indicating closer access to upper boat decks and better cabin proximity.`
        : '';

    const breakdownText = [c1, c2, c3]
      .filter((x): x is GroupStat => Boolean(x))
      .map((x) => `${x.label}: ${formatPct(x.survivalRate, 1)} (${formatInt(x.survived)}/${formatInt(x.total)})`)
      .join(', ');

    classFinding = {
      id: 'class',
      number: '02',
      question: 'Did passenger class affect survival?',
      available: true,
      headlineResult:
        gap >= 5
          ? `Yes — ${top.label} survived at ${formatPct(top.survivalRate, 1)} vs. ${formatPct(bottom.survivalRate, 1)} in ${bottom.label}`
          : `Only modestly — rates ranged from ${formatPct(bottom.survivalRate, 1)} to ${formatPct(top.survivalRate, 1)}`,
      comparisonMetric: `${gap.toFixed(1)} pp gap`,
      comparisonSublabel: ratio ? `${top.label} is ${ratio.toFixed(2)}× ${bottom.label}` : 'Highest vs. lowest class',
      explanation: `Survival moved steadily across ticket tiers (${breakdownText}). ${top.label} passengers achieved a ${gap.toFixed(1)} percentage-point edge over ${bottom.label}.${fareNote}`,
      bars: byClass.map((c) => ({
        label: c.label,
        value: c.survivalRate,
        detail: `${formatInt(c.survived)} / ${formatInt(c.total)}`,
        primary: c.key === top.key,
      })),
    };
  } else {
    classFinding = {
      id: 'class',
      number: '02',
      question: 'Did passenger class affect survival?',
      available: false,
      headlineResult: 'Insufficient columns to compute',
      comparisonMetric: 'N/A',
      comparisonSublabel: 'Requires survived and pclass columns',
      explanation: 'Upload a dataset with survival and passenger class values (at least two classes) to evaluate class differences.',
      bars: [],
    };
  }

  // Finding 3: Age Group
  const populatedAges = byAgeGroup.filter((g) => g.key !== 'Missing' && g.total > 0);
  let ageFinding: Finding;
  if (populatedAges.length >= 2) {
    const sorted = [...populatedAges].sort((a, b) => b.survivalRate - a.survivalRate);
    const highest = sorted[0];
    const lowest = sorted[sorted.length - 1];
    const spread = roundTo(highest.survivalRate - lowest.survivalRate, 1);
    const smallGroups = populatedAges.filter((g) => g.total < 30).map((g) => `${g.label} (n=${g.total})`);
    const caution =
      smallGroups.length > 0
        ? ` Note the small subgroup size for ${smallGroups.join(' and ')}, which makes that percentage more sensitive to a few records.`
        : '';
    const avgNote =
      ageStats.survivorMean !== null && ageStats.nonSurvivorMean !== null
        ? ` Across all recorded ages, survivors averaged ${formatNum(ageStats.survivorMean, 1)} years (median ${formatNum(ageStats.survivorMedian, 1)}) compared with ${formatNum(ageStats.nonSurvivorMean, 1)} years (median ${formatNum(ageStats.nonSurvivorMedian, 1)}) for non-survivors.`
        : '';

    ageFinding = {
      id: 'age',
      number: '03',
      question: 'Was age related to survival?',
      available: true,
      headlineResult:
        spread >= 5
          ? `Yes — ${highest.label} (${highest.rangeLabel}) led at ${formatPct(highest.survivalRate, 1)}, while ${lowest.label} was ${formatPct(lowest.survivalRate, 1)}`
          : `Weak relationship — group rates differed by ${spread.toFixed(1)} percentage points`,
      comparisonMetric: `${spread.toFixed(1)} pp spread`,
      comparisonSublabel: `${highest.label} vs. ${lowest.label} age group`,
      explanation: `Grouping passengers with pd.cut()-equivalent bands shows ${highest.label} (${formatInt(highest.survived)}/${formatInt(highest.total)}, ${formatPct(highest.survivalRate, 1)}) had the highest survival rate, whereas ${lowest.label} (${formatInt(lowest.survived)}/${formatInt(lowest.total)}, ${formatPct(lowest.survivalRate, 1)}) had the lowest — a ${spread.toFixed(1)} percentage-point spread.${avgNote}${caution}`,
      bars: populatedAges.map((g) => ({
        label: g.label,
        value: g.survivalRate,
        detail: `${formatInt(g.survived)} / ${formatInt(g.total)}`,
        primary: g.key === highest.key,
      })),
    };
  } else {
    ageFinding = {
      id: 'age',
      number: '03',
      question: 'Was age related to survival?',
      available: false,
      headlineResult: 'Insufficient columns to compute',
      comparisonMetric: 'N/A',
      comparisonSublabel: 'Requires survived and age columns',
      explanation: 'Upload a dataset with valid survival outcomes and numeric age values across at least two age groups.',
      bars: [],
    };
  }

  return [genderFinding, classFinding, ageFinding];
}

export function buildAiPayload(
  datasetName: string,
  cleaningApplied: boolean,
  cleaning: CleaningResult,
  eda: EdaResults,
) {
  return {
    datasetName,
    cleaningApplied,
    summary: {
      rawShape: [cleaning.before.rows, cleaning.before.cols],
      activeShape: [cleaning.after.rows, cleaning.after.cols],
      duplicatesDetected: cleaning.duplicatesFound,
      duplicatesRemoved: cleaning.duplicatesRemoved,
      ageValuesImputed: cleaning.ageFilledTotal,
      embarkedValuesImputed: cleaning.embarkedFilledTotal,
      droppedColumn: cleaning.droppedColumn,
      totals: {
        passengers: eda.total,
        withSurvivalOutcome: eda.withSurvival,
        survivors: eda.survivors,
        nonSurvivors: eda.nonSurvivors,
        overallSurvivalRatePct: eda.survivalRate,
      },
      byGender: eda.byGender.map((g) => ({
        group: g.label,
        total: g.total,
        survived: g.survived,
        survivalRatePct: g.survivalRate,
      })),
      byClass: eda.byClass.map((c) => ({
        group: c.label,
        total: c.total,
        survived: c.survived,
        survivalRatePct: c.survivalRate,
      })),
      byAgeGroup: eda.byAgeGroup.map((a) => ({
        group: a.label,
        range: a.rangeLabel,
        total: a.total,
        survived: a.survived,
        survivalRatePct: a.survivalRate,
      })),
      ageAverages: {
        survivorMean: eda.ageStats.survivorMean,
        nonSurvivorMean: eda.ageStats.nonSurvivorMean,
        survivorMedian: eda.ageStats.survivorMedian,
        nonSurvivorMedian: eda.ageStats.nonSurvivorMedian,
      },
      byEmbarked: eda.byEmbarked.map((e) => ({
        port: e.label,
        total: e.total,
        survivalRatePct: e.survivalRate,
        firstClassPct: e.firstClassPct,
      })),
      genderByClass: eda.genderByClass,
      strongestSubgroup: eda.strongestSubgroup,
      weakestSubgroup: eda.weakestSubgroup,
      fareMedianByClass: eda.fareStats.byClass,
    },
  };
}

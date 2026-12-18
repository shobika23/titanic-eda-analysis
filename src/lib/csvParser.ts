import Papa from 'papaparse';
import type { ColumnMapping, ColumnRole, DataRow, ParsedDataset, SchemaKind } from '../types/eda';
import { normalizeCell } from './stats';

const ROLE_ALIASES: Record<Exclude<ColumnRole, 'other'>, string[]> = {
  survived: ['survived', 'survival', 'is_survived', 'target'],
  alive: ['alive'],
  pclass: ['pclass', 'passenger_class', 'passengerclass', 'ticket_class', 'p_class'],
  class_label: ['class'],
  sex: ['sex', 'gender'],
  age: ['age', 'passenger_age', 'years'],
  sibsp: ['sibsp', 'siblings_spouses', 'siblings/spouses aboard', 'siblings_spouses_aboard', 'sib_sp'],
  parch: ['parch', 'parents_children', 'parents/children aboard', 'parents_children_aboard', 'par_ch'],
  fare: ['fare', 'ticket_fare', 'price'],
  embarked: ['embarked', 'port', 'embarkation', 'embarked_port'],
  embark_town: ['embark_town', 'embarktown', 'port_name', 'town'],
  deck: ['deck'],
  cabin: ['cabin', 'cabin_number'],
  name: ['name', 'passenger_name', 'fullname', 'full_name'],
  ticket: ['ticket', 'ticket_number'],
  passenger_id: ['passengerid', 'passenger_id', 'id'],
};

function canonicalKey(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, ' ');
}

function compactKey(header: string): string {
  return header.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {
    survived: null,
    pclass: null,
    sex: null,
    age: null,
    sibsp: null,
    parch: null,
    fare: null,
    embarked: null,
    embark_town: null,
    deck: null,
    cabin: null,
    name: null,
    ticket: null,
    passenger_id: null,
    alive: null,
    class_label: null,
  };

  const roles = Object.keys(ROLE_ALIASES) as Array<Exclude<ColumnRole, 'other'>>;
  for (const role of roles) {
    const aliases = ROLE_ALIASES[role];
    const match = headers.find((h) => {
      const ck = canonicalKey(h);
      const cmp = compactKey(h);
      return aliases.some((alias) => ck === alias || cmp === alias.replace(/[^a-z0-9]/g, ''));
    });
    if (match) {
      mapping[role] = match;
    }
  }

  return mapping;
}

export function roleForColumn(columnName: string, mapping: ColumnMapping): ColumnRole {
  const entries = Object.entries(mapping) as Array<[Exclude<ColumnRole, 'other'>, string | null]>;
  for (const [role, mapped] of entries) {
    if (mapped === columnName) return role;
  }
  return 'other';
}

function detectSchemaKind(headers: string[], mapping: ColumnMapping): SchemaKind {
  const lower = new Set(headers.map((h) => h.trim().toLowerCase()));
  if (lower.has('deck') && lower.has('embark_town') && lower.has('who')) {
    return 'seaborn';
  }
  if (mapping.passenger_id && mapping.name && mapping.cabin && mapping.ticket) {
    return 'kaggle';
  }
  return 'custom';
}

export function parseCsvText(csvText: string, fileName: string): ParsedDataset {
  const cleanedText = csvText.replace(/^\uFEFF/, '');
  if (!cleanedText.trim()) {
    throw new Error('The uploaded CSV file is empty.');
  }

  const parsed = Papa.parse<string[]>(cleanedText, {
    header: false,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
  });

  if (parsed.data.length === 0) {
    throw new Error('No rows could be read from the CSV file.');
  }

  const rawHeaders = parsed.data[0].map((h, idx) => {
    const trimmed = String(h ?? '').trim();
    return trimmed || `unnamed_${idx}`;
  });

  // Deduplicate identical header names safely so rows never lose values.
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const count = seen.get(h) ?? 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });

  const dataRows = parsed.data.slice(1);
  if (dataRows.length === 0) {
    throw new Error('The CSV contains a header row but no passenger records.');
  }

  if (dataRows.length > 50000) {
    throw new Error('CSV files larger than 50,000 rows are not supported in browser-side EDA.');
  }

  const warnings: string[] = [];
  if (parsed.errors.length > 0) {
    const sampleErr = parsed.errors[0];
    warnings.push(
      `Parser reported ${parsed.errors.length} formatting notice${parsed.errors.length > 1 ? 's' : ''} (first near row ${(sampleErr.row ?? 0) + 1}: ${sampleErr.message}).`,
    );
  }

  const rows: DataRow[] = [];
  let raggedCount = 0;

  for (let i = 0; i < dataRows.length; i += 1) {
    const arr = dataRows[i];
    if (!Array.isArray(arr) || arr.every((cell) => String(cell ?? '').trim() === '')) {
      continue;
    }
    if (arr.length !== headers.length) {
      raggedCount += 1;
    }
    const row: DataRow = {};
    for (let c = 0; c < headers.length; c += 1) {
      row[headers[c]] = normalizeCell(arr[c]);
    }
    rows.push(row);
  }

  if (rows.length === 0) {
    throw new Error('All data rows in the CSV were blank.');
  }

  if (raggedCount > 0) {
    warnings.push(
      `${raggedCount} row${raggedCount > 1 ? 's' : ''} had a different column count than the header; missing trailing fields were filled as null.`,
    );
  }

  const mapping = detectColumnMapping(headers);
  if (!mapping.survived && !mapping.alive) {
    warnings.push(
      'No "survived" or "alive" column was detected. Inspection and cleaning work normally, while survival-rate comparisons require a survival outcome column.',
    );
  }
  if (!mapping.age) {
    warnings.push('No "age" column was detected; age-group analysis and age imputation are skipped.');
  }
  if (!mapping.pclass && !mapping.class_label) {
    warnings.push('No passenger class ("pclass" or "class") column was detected.');
  }
  if (!mapping.sex) {
    warnings.push('No "sex" or "gender" column was detected.');
  }

  return {
    fileName,
    schemaKind: detectSchemaKind(headers, mapping),
    headers,
    rows,
    mapping,
    warnings,
    loadedAt: new Date().toISOString(),
  };
}

export function exportRowsToCsv(headers: string[], rows: DataRow[]): string {
  const matrix = rows.map((row) =>
    headers.map((h) => {
      const v = row[h];
      if (v === null || v === undefined) return '';
      return String(v);
    }),
  );
  return Papa.unparse({ fields: headers, data: matrix });
}

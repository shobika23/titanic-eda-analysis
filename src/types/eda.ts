export type SectionId =
  | 'home'
  | 'upload'
  | 'inspection'
  | 'cleaning'
  | 'eda'
  | 'insights'
  | 'analytics'
  | 'report'
  | 'notebook';

export type CellValue = string | number | boolean | null;
export type DataRow = Record<string, CellValue>;

export type SchemaKind = 'seaborn' | 'kaggle' | 'custom';

export type PandasDtype = 'int64' | 'float64' | 'bool' | 'object' | 'category';

export type ColumnRole =
  | 'survived'
  | 'pclass'
  | 'sex'
  | 'age'
  | 'sibsp'
  | 'parch'
  | 'fare'
  | 'embarked'
  | 'embark_town'
  | 'deck'
  | 'cabin'
  | 'name'
  | 'ticket'
  | 'passenger_id'
  | 'alive'
  | 'class_label'
  | 'other';

export interface ColumnMapping {
  survived: string | null;
  pclass: string | null;
  sex: string | null;
  age: string | null;
  sibsp: string | null;
  parch: string | null;
  fare: string | null;
  embarked: string | null;
  embark_town: string | null;
  deck: string | null;
  cabin: string | null;
  name: string | null;
  ticket: string | null;
  passenger_id: string | null;
  alive: string | null;
  class_label: string | null;
}

export interface ColumnInfo {
  index: number;
  name: string;
  dtype: PandasDtype;
  nonNull: number;
  missing: number;
  missingPct: number;
  unique: number;
  sample: string;
  role: ColumnRole;
}

export interface NumericDescribe {
  column: string;
  count: number;
  mean: number;
  std: number;
  min: number;
  q25: number;
  q50: number;
  q75: number;
  max: number;
}

export interface ObjectDescribe {
  column: string;
  count: number;
  unique: number;
  top: string;
  freq: number;
}

export interface MissingSummaryItem {
  column: string;
  missing: number;
  missingPct: number;
  nonNull: number;
}

export interface InspectionResult {
  rows: number;
  cols: number;
  totalCells: number;
  totalMissingCells: number;
  completenessPct: number;
  columns: ColumnInfo[];
  numericDescribe: NumericDescribe[];
  objectDescribe: ObjectDescribe[];
  missingSummary: MissingSummaryItem[];
  duplicateIndices: number[];
  duplicateCount: number;
  duplicatePct: number;
  dtypeCounts: Record<PandasDtype, number>;
  estimatedMemoryKb: number;
}

export interface CleaningConfig {
  imputeAge: boolean;
  imputeEmbarked: boolean;
  dropDeck: boolean;
  removeDuplicates: boolean;
  standardizeTypes: boolean;
}

export const DEFAULT_CLEANING_CONFIG: CleaningConfig = {
  imputeAge: true,
  imputeEmbarked: true,
  dropDeck: true,
  removeDuplicates: false,
  standardizeTypes: true,
};

export const RAW_CLEANING_CONFIG: CleaningConfig = {
  imputeAge: false,
  imputeEmbarked: false,
  dropDeck: false,
  removeDuplicates: false,
  standardizeTypes: false,
};

export interface AgeImputationEntry {
  pclass: string;
  sex: string;
  median: number | null;
  observedCount: number;
  filledCount: number;
  usedFallback: boolean;
}

export interface DtypeChange {
  column: string;
  before: PandasDtype;
  after: PandasDtype;
  reason: string;
}

export interface CleaningResult {
  headers: string[];
  rows: DataRow[];
  mapping: ColumnMapping;
  before: InspectionResult;
  after: InspectionResult;
  ageColumn: string | null;
  ageOverallMedian: number | null;
  ageImputationMatrix: AgeImputationEntry[];
  ageFilledTotal: number;
  embarkedColumn: string | null;
  embarkedMode: string | null;
  embarkedCounts: Array<{ label: string; count: number }>;
  embarkedFilledTotal: number;
  embarkTownFilledTotal: number;
  droppedColumn: string | null;
  droppedColumnMissing: number;
  droppedColumnMissingPct: number;
  droppedReason: string | null;
  duplicatesFound: number;
  duplicatesRemoved: number;
  dtypeChanges: DtypeChange[];
  anyStepEnabled: boolean;
}

export interface GroupStat {
  key: string;
  label: string;
  total: number;
  survived: number;
  nonSurvived: number;
  survivalRate: number;
  sharePct: number;
}

export interface AgeGroupStat extends GroupStat {
  rangeLabel: string;
  medianAge: number | null;
}

export interface EmbarkStat extends GroupStat {
  code: string;
  firstClassPct: number | null;
  medianFare: number | null;
}

export interface HistogramBin {
  label: string;
  start: number;
  end: number;
  survived: number;
  nonSurvived: number;
  total: number;
}

export interface CrossTabRow {
  pclass: string;
  femaleRate: number | null;
  femaleSurvived: number;
  femaleTotal: number;
  maleRate: number | null;
  maleSurvived: number;
  maleTotal: number;
}

export interface AgeSexRow {
  group: string;
  femaleRate: number | null;
  femaleTotal: number;
  maleRate: number | null;
  maleTotal: number;
}

export interface ClassFareStat {
  label: string;
  count: number;
  mean: number | null;
  median: number | null;
}

export interface Finding {
  id: 'gender' | 'class' | 'age';
  number: string;
  question: string;
  available: boolean;
  headlineResult: string;
  comparisonMetric: string;
  comparisonSublabel: string;
  explanation: string;
  bars: Array<{ label: string; value: number; detail: string; primary?: boolean }>;
}

export interface EdaResults {
  total: number;
  withSurvival: number;
  survivors: number;
  nonSurvivors: number;
  unknownSurvived: number;
  survivalRate: number;
  nonSurvivalRate: number;
  byGender: GroupStat[];
  byClass: GroupStat[];
  byAgeGroup: AgeGroupStat[];
  byFamilySize: GroupStat[];
  byAlone: GroupStat[];
  byEmbarked: EmbarkStat[];
  ageHistogram: HistogramBin[];
  ageStats: {
    count: number;
    mean: number | null;
    median: number | null;
    std: number | null;
    min: number | null;
    max: number | null;
    survivorMean: number | null;
    nonSurvivorMean: number | null;
    survivorMedian: number | null;
    nonSurvivorMedian: number | null;
  };
  fareHistogramFull: HistogramBin[];
  fareHistogramFocused: HistogramBin[];
  fareOutlierCount: number;
  fareStats: {
    count: number;
    mean: number | null;
    median: number | null;
    q25: number | null;
    q75: number | null;
    min: number | null;
    max: number | null;
    zeroCount: number;
    byClass: ClassFareStat[];
  };
  genderByClass: CrossTabRow[];
  ageGroupByGender: AgeSexRow[];
  findings: Finding[];
  strongestSubgroup: { label: string; rate: number; survived: number; total: number } | null;
  weakestSubgroup: { label: string; rate: number; survived: number; total: number } | null;
}

export interface ParsedDataset {
  fileName: string;
  schemaKind: SchemaKind;
  headers: string[];
  rows: DataRow[];
  mapping: ColumnMapping;
  warnings: string[];
  loadedAt: string;
}

export interface AiNarrative {
  model: string;
  generatedAt: string;
  executiveSummary: string;
  genderExplanation: string;
  classExplanation: string;
  ageExplanation: string;
  methodologyNote: string;
}

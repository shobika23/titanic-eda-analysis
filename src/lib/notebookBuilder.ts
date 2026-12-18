import type { SchemaKind } from '../types/eda';

export interface NotebookCell {
  id: string;
  section: string;
  cell_type: 'markdown' | 'code';
  source: string;
}

export interface JupyterNotebookJson {
  nbformat: number;
  nbformat_minor: number;
  metadata: {
    kernelspec: {
      display_name: string;
      language: string;
      name: string;
    };
    language_info: {
      name: string;
      version: string;
      mimetype: string;
      file_extension: string;
      pygments_lexer: string;
      codemirror_mode: { name: string; version: number };
      nbconvert_exporter: string;
    };
  };
  cells: Array<{
    id: string;
    cell_type: 'markdown' | 'code';
    metadata: Record<string, unknown>;
    source: string[];
    execution_count?: null;
    outputs?: unknown[];
  }>;
}

function toSourceLines(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trimEnd();
  const lines = normalized.split('\n');
  return lines.map((line, idx) => (idx < lines.length - 1 ? `${line}\n` : line));
}

export function buildNotebookCells(fileName = 'titanic.csv', schemaKind: SchemaKind = 'seaborn'): NotebookCell[] {
  const safeFileName = fileName.replace(/['"\\]/g, '') || 'titanic.csv';
  const datasetHint =
    schemaKind === 'kaggle'
      ? 'This notebook defaults to the uploaded Kaggle-format CSV (and also supports Seaborn `titanic`).'
      : 'This notebook loads the local CSV file first and automatically falls back to `sns.load_dataset("titanic")`.';

  return [
    {
      id: 'cell-title',
      section: 'Overview',
      cell_type: 'markdown',
      source: `# Exploratory Data Analysis (EDA) on Titanic

**InternCircle — Project 01 (Learner Guide Workflow)**

This notebook executes a complete, reproducible Exploratory Data Analysis on the Titanic passenger dataset using Python 3, Pandas, NumPy, Matplotlib, and Seaborn.

### Contents
1. Environment Imports & Plot Styling
2. Dataset Loading
3. Data Inspection (\`head\`, \`shape\`, \`info\`, \`describe\`, \`isna\`, \`duplicated\`)
4. Missing-Value Analysis
5. Data Cleaning (without blindly dropping rows)
6. Duplicate Verification & Data Type Corrections
7. Feature Engineering, Grouping & Survival Rate Calculations
8. Data Visualizations
9. Three Analytical Questions & Data-Backed Answers
10. Final Conclusion`,
    },
    {
      id: 'cell-imports',
      section: '1. Imports',
      cell_type: 'code',
      source: `# 1. Python imports and visual defaults
from pathlib import Path
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

# Clean display settings for tables and plots
pd.set_option("display.max_columns", None)
pd.set_option("display.float_format", lambda x: f"{x:,.2f}")

NAVY = "#0F2D59"
STEEL = "#3B6EA5"
SLATE = "#94A3B8"
TEAL = "#0D7A5F"
AMBER = "#B45309"

sns.set_theme(style="whitegrid", context="notebook")
plt.rcParams.update({
    "figure.figsize": (8.5, 4.8),
    "figure.dpi": 110,
    "axes.edgecolor": "#CBD5E1",
    "axes.linewidth": 0.8,
    "axes.titleweight": "bold",
    "axes.titlesize": 13,
    "axes.labelcolor": "#0F172A",
    "xtick.color": "#334155",
    "ytick.color": "#334155",
    "grid.color": "#E2E8F0",
})

print("Libraries loaded successfully.")
print(f"pandas {pd.__version__} | numpy {np.__version__} | seaborn {sns.__version__}")`,
    },
    {
      id: 'cell-load-md',
      section: '2. Load Dataset',
      cell_type: 'markdown',
      source: `## 2. Dataset Loading

${datasetHint} Column names are standardized to lowercase with underscores only after checking the raw schema so the exact same pipeline runs cleanly on both Seaborn \`titanic\` and Kaggle \`train.csv\`.`,
    },
    {
      id: 'cell-load',
      section: '2. Load Dataset',
      cell_type: 'code',
      source: `# 2. Load the Titanic dataset from local CSV or Seaborn built-in dataset
csv_candidates = [Path("${safeFileName}"), Path("titanic.csv"), Path("train.csv")]
local_file = next((p for p in csv_candidates if p.exists()), None)

if local_file is not None:
    df_raw = pd.read_csv(local_file)
    data_source = str(local_file)
else:
    df_raw = sns.load_dataset("titanic")
    data_source = "seaborn.load_dataset('titanic')"

# Keep an unmodified copy and standardize column names for consistent scripting
df = df_raw.copy()
df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]

# If using Kaggle CSV (which has 'cabin' instead of 'deck'), extract first cabin letter as 'deck'
if "deck" not in df.columns and "cabin" in df.columns:
    df["deck"] = df["cabin"].dropna().astype(str).str.strip().str[0]

# Normalize core column values cleanly
if "survived" not in df.columns and "alive" in df.columns:
    df["survived"] = df["alive"].str.strip().str.lower().map({"yes": 1, "no": 0})
if "sex" in df.columns:
    df["sex"] = df["sex"].astype("string").str.strip().str.lower()
if "embarked" in df.columns:
    df["embarked"] = df["embarked"].astype("string").str.strip().str.upper()

print(f"Loaded dataset from: {data_source}")
print(f"Raw shape: {df_raw.shape[0]} rows x {df_raw.shape[1]} columns")`,
    },
    {
      id: 'cell-inspect-md',
      section: '3. Data Inspection',
      cell_type: 'markdown',
      source: `## 3. Data Inspection

Inspect the raw dataset structure before modifying any values using \`df.head()\`, \`df.shape\`, \`df.info()\`, \`df.describe()\`, \`df.isna().sum()\`, and \`df.duplicated().sum()\`.`,
    },
    {
      id: 'cell-head-shape',
      section: '3. Data Inspection',
      cell_type: 'code',
      source: `# 3a. Preview the first 5 rows and dataset shape
print("Shape (rows, columns):", df.shape)
print("Columns:", list(df.columns))
print("\\nFirst 5 rows:")
print(df.head().to_string())`,
    },
    {
      id: 'cell-info-describe',
      section: '3. Data Inspection',
      cell_type: 'code',
      source: `# 3b. Column metadata and summary statistics
print("=== df.info() ===")
df.info()

print("\\n=== df.describe() (numeric columns) ===")
print(df.describe().T.to_string())

obj_cols = df.select_dtypes(include=["object", "category", "string", "bool"]).columns
if len(obj_cols) > 0:
    print("\\n=== df.describe() (categorical / boolean columns) ===")
    print(df[obj_cols].describe().T.to_string())`,
    },
    {
      id: 'cell-missing-md',
      section: '4. Missing Values',
      cell_type: 'markdown',
      source: `## 4. Missing-Value Analysis & Duplicate Check

Count missing values and missing percentages in every column, and check for exact duplicate rows before making cleaning decisions.`,
    },
    {
      id: 'cell-missing',
      section: '4. Missing Values',
      cell_type: 'code',
      source: `# 4. Missing values per column and duplicate count
missing_counts = df.isna().sum()
missing_pct = (df.isna().mean() * 100).round(2)
missing_table = (
    pd.DataFrame({"missing_count": missing_counts, "missing_pct": missing_pct})
    .sort_values("missing_count", ascending=False)
)

print("=== Missing Values by Column (Before Cleaning) ===")
print(missing_table.to_string())
print(f"\\nTotal missing cells: {int(missing_counts.sum())} of {df.size} ({df.isna().mean().mean() * 100:.2f}%)")

dup_count_before = int(df.duplicated().sum())
print(f"Exact duplicate rows (df.duplicated().sum()): {dup_count_before}")`,
    },
    {
      id: 'cell-missing-plot',
      section: '4. Missing Values',
      cell_type: 'code',
      source: `# Visualize columns with at least one missing value
cols_with_na = missing_table[missing_table["missing_count"] > 0]
if not cols_with_na.empty:
    fig, ax = plt.subplots(figsize=(8, max(3.2, len(cols_with_na) * 0.75)))
    bars = ax.barh(cols_with_na.index[::-1], cols_with_na["missing_pct"][::-1], color=NAVY)
    ax.set_xlabel("Missing Values (%)")
    ax.set_title("Percentage of Missing Values by Column (Raw Dataset)")
    ax.set_xlim(0, 100)
    for bar, (_, row) in zip(bars, cols_with_na[::-1].iterrows()):
        ax.text(
            bar.get_width() + 1.5,
            bar.get_y() + bar.get_height() / 2,
            f"{int(row['missing_count'])} ({row['missing_pct']:.1f}%)",
            va="center",
            fontsize=9,
            color="#0F172A",
        )
    plt.tight_layout()
    plt.show()
else:
    print("No missing values detected in the raw dataset.")`,
    },
    {
      id: 'cell-clean-md',
      section: '5. Data Cleaning',
      cell_type: 'markdown',
      source: `## 5. Data Cleaning

Cleaning decisions follow the learner guide strictly without removing passenger rows blindly:
1. **Impute \`age\`** using the median age of passengers sharing the same \`pclass\` and \`sex\` (with overall median as fallback if a subgroup has no observed ages).
2. **Impute \`embarked\`** (and \`embark_town\`, if present) using the most frequent category (mode).
3. **Drop \`deck\`** because the overwhelming majority of entries are missing (dropping rows instead would lose most of the dataset).
4. **Inspect duplicates** without blindly deleting them, because the Seaborn Titanic table lacks \`passenger_id\` and \`name\`, meaning two distinct third-class passengers can legitimately share identical age, sex, class, and fare.
5. **Verify and cast column data types** to appropriate numeric and categorical types.`,
    },
    {
      id: 'cell-clean',
      section: '5. Data Cleaning',
      cell_type: 'code',
      source: `# 5. Execute cleaning pipeline on a fresh copy
df_clean = df.copy()
missing_before_total = int(df_clean.isna().sum().sum())
shape_before = df_clean.shape

# Step 5.1: Fill missing Age using median grouped by Pclass and Sex
age_filled = 0
if {"age", "pclass", "sex"}.issubset(df_clean.columns):
    age_medians = df_clean.groupby(["pclass", "sex"])["age"].median()
    print("=== Median Age Lookup by (pclass, sex) ===")
    print(age_medians.unstack().to_string())
    age_filled = int(df_clean["age"].isna().sum())
    group_median_series = df_clean.groupby(["pclass", "sex"])["age"].transform("median")
    df_clean["age"] = df_clean["age"].fillna(group_median_series).fillna(df_clean["age"].median())
    print(f"\\nFilled {age_filled} missing age values.")

# Step 5.2: Fill missing Embarked using the mode
embarked_filled = 0
if "embarked" in df_clean.columns:
    embarked_mode = df_clean["embarked"].mode(dropna=True).iloc[0]
    embarked_filled = int(df_clean["embarked"].isna().sum())
    df_clean["embarked"] = df_clean["embarked"].fillna(embarked_mode)
    print(f"Filled {embarked_filled} missing embarked values with mode '{embarked_mode}'.")

if "embark_town" in df_clean.columns:
    town_mode = df_clean["embark_town"].mode(dropna=True).iloc[0]
    df_clean["embark_town"] = df_clean["embark_town"].fillna(town_mode)

# Step 5.3: Drop Deck column due to excessive missing values
if "deck" in df_clean.columns:
    deck_na_pct = df_clean["deck"].isna().mean() * 100
    df_clean = df_clean.drop(columns=["deck"])
    print(f"Dropped 'deck' column ({deck_na_pct:.1f}% missing).")

# Step 5.4: Check duplicate records (report only; do not drop blindly)
dup_count_after = int(df_clean.duplicated().sum())
print(f"Duplicate rows detected after cleaning: {dup_count_after} (retained to avoid removing distinct passengers without IDs).")

# Step 5.5: Convert appropriate columns to clean data types
for int_col in ["survived", "pclass", "sibsp", "parch"]:
    if int_col in df_clean.columns and df_clean[int_col].isna().sum() == 0:
        df_clean[int_col] = pd.to_numeric(df_clean[int_col], errors="coerce").astype("int64")

for float_col in ["age", "fare"]:
    if float_col in df_clean.columns:
        df_clean[float_col] = pd.to_numeric(df_clean[float_col], errors="coerce").astype("float64")

for cat_col in ["sex", "embarked", "class", "embark_town", "who"]:
    if cat_col in df_clean.columns:
        df_clean[cat_col] = df_clean[cat_col].astype("category")

# Before-and-after cleaning summary
comparison = pd.DataFrame({
    "Before Cleaning": [shape_before[0], shape_before[1], missing_before_total, dup_count_before],
    "After Cleaning": [df_clean.shape[0], df_clean.shape[1], int(df_clean.isna().sum().sum()), dup_count_after],
}, index=["Rows", "Columns", "Total Missing Cells", "Duplicate Rows"])
print("\\n=== Before vs. After Cleaning ===")
print(comparison.to_string())`,
    },
    {
      id: 'cell-eda-md',
      section: '6. Grouping & Survival',
      cell_type: 'markdown',
      source: `## 6. Feature Engineering, Grouping & Survival Rate Calculations

Create derived columns \`family_size\` (\`sibsp + parch + 1\`) and \`age_group\` using \`pd.cut()\`, then compute survival rates across gender, passenger class, age group, family size, and embarkation port.`,
    },
    {
      id: 'cell-eda-calc',
      section: '6. Grouping & Survival',
      cell_type: 'code',
      source: `# 6. Feature engineering and grouped survival summaries
if {"sibsp", "parch"}.issubset(df_clean.columns):
    df_clean["family_size"] = df_clean["sibsp"] + df_clean["parch"] + 1
    df_clean["family_group"] = np.where(df_clean["family_size"] >= 7, "7+", df_clean["family_size"].astype(str))

# Age groups created via pd.cut() (include_lowest=True captures infants under 1 year)
age_bins = [0, 12, 19, 39, 59, 120]
age_labels = ["Child", "Teen", "Adult", "Middle-aged", "Senior"]
df_clean["age_group"] = pd.cut(
    df_clean["age"],
    bins=age_bins,
    labels=age_labels,
    right=True,
    include_lowest=True,
)

def survival_summary(frame: pd.DataFrame, col: str) -> pd.DataFrame:
    tbl = (
        frame.groupby(col, observed=False)["survived"]
        .agg(passengers="count", survivors="sum", survival_rate=lambda s: s.mean() * 100)
        .reset_index()
    )
    tbl["non_survivors"] = tbl["passengers"] - tbl["survivors"]
    return tbl[tbl["passengers"] > 0]

total_passengers = len(df_clean)
total_survivors = int(df_clean["survived"].sum())
total_non_survivors = total_passengers - total_survivors
overall_rate = (total_survivors / total_passengers) * 100

print(f"Overall: {total_survivors} survived / {total_passengers} passengers ({overall_rate:.1f}%)\\n")

sex_stats = survival_summary(df_clean, "sex")
class_stats = survival_summary(df_clean, "pclass")
age_stats = survival_summary(df_clean, "age_group")
embark_stats = survival_summary(df_clean, "embarked")
family_stats = survival_summary(df_clean, "family_group")

print("=== Survival by Gender ===")
print(sex_stats.to_string(index=False))
print("\\n=== Survival by Passenger Class ===")
print(class_stats.to_string(index=False))
print("\\n=== Survival by Age Group (pd.cut) ===")
print(age_stats.to_string(index=False))
print("\\n=== Survival by Embarkation Port ===")
print(embark_stats.to_string(index=False))`,
    },
    {
      id: 'cell-viz-md',
      section: '7. Visualizations',
      cell_type: 'markdown',
      source: `## 7. Data Visualizations

Every chart uses calculated values from \`df_clean\` with clear titles, axis labels, and legends.`,
    },
    {
      id: 'cell-viz-main',
      section: '7. Visualizations',
      cell_type: 'code',
      source: `# 7a. Survival by Gender, Passenger Class, and Age Group
fig, axes = plt.subplots(1, 3, figsize=(16, 4.8))

# Gender
ax = axes[0]
bars = ax.bar(sex_stats["sex"].astype(str).str.title(), sex_stats["survival_rate"], color=[NAVY, SLATE], width=0.55)
ax.set_title("Survival Rate by Gender")
ax.set_ylabel("Survival Rate (%)")
ax.set_ylim(0, 100)
for b in bars:
    ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 2, f"{b.get_height():.1f}%", ha="center", fontsize=9.5)

# Passenger Class
ax = axes[1]
bars = ax.bar([f"Class {c}" for c in class_stats["pclass"]], class_stats["survival_rate"], color=[NAVY, STEEL, SLATE], width=0.55)
ax.set_title("Survival Rate by Passenger Class")
ax.set_ylim(0, 100)
for b in bars:
    ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 2, f"{b.get_height():.1f}%", ha="center", fontsize=9.5)

# Age Group
ax = axes[2]
bars = ax.bar(age_stats["age_group"].astype(str), age_stats["survival_rate"], color=STEEL, width=0.6)
ax.set_title("Survival Rate by Age Group")
ax.set_ylim(0, 100)
ax.tick_params(axis="x", rotation=18)
for b in bars:
    ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 2, f"{b.get_height():.1f}%", ha="center", fontsize=9)

plt.tight_layout()
plt.show()`,
    },
    {
      id: 'cell-viz-extra',
      section: '7. Visualizations',
      cell_type: 'code',
      source: `# 7b. Family Size, Embarkation Port, and Age / Fare Distributions
fig, axes = plt.subplots(2, 2, figsize=(13.5, 9.2))

# Family Size
order_fam = [k for k in ["1", "2", "3", "4", "5", "6", "7+"] if k in set(family_stats["family_group"])]
fam_ordered = family_stats.set_index("family_group").loc[order_fam].reset_index()
axes[0, 0].bar(fam_ordered["family_group"], fam_ordered["survival_rate"], color=NAVY)
axes[0, 0].set_title("Survival Rate by Family Size")
axes[0, 0].set_xlabel("Family Size (sibsp + parch + 1)")
axes[0, 0].set_ylabel("Survival Rate (%)")
axes[0, 0].set_ylim(0, 100)

# Embarkation Port
port_names = {"C": "Cherbourg (C)", "Q": "Queenstown (Q)", "S": "Southampton (S)"}
port_labels = [port_names.get(str(p), str(p)) for p in embark_stats["embarked"]]
axes[0, 1].bar(port_labels, embark_stats["survival_rate"], color=[NAVY, STEEL, SLATE], width=0.55)
axes[0, 1].set_title("Survival Rate by Embarkation Port")
axes[0, 1].set_ylabel("Survival Rate (%)")
axes[0, 1].set_ylim(0, 100)

# Age Distribution Histogram
df_clean["outcome"] = np.where(df_clean["survived"] == 1, "Survived", "Did Not Survive")
sns.histplot(
    data=df_clean,
    x="age",
    hue="outcome",
    hue_order=["Did Not Survive", "Survived"],
    bins=16,
    multiple="stack",
    palette={"Did Not Survive": SLATE, "Survived": NAVY},
    ax=axes[1, 0],
)
axes[1, 0].set_title("Passenger Age Distribution by Survival")
axes[1, 0].set_xlabel("Age (years)")
axes[1, 0].set_ylabel("Passengers")

# Fare Distribution Histogram (focused up to 150 to keep bulk readable; full stats noted)
fare_cap = df_clean[df_clean["fare"] <= 150]
sns.histplot(data=fare_cap, x="fare", bins=20, color=STEEL, ax=axes[1, 1])
axes[1, 1].set_title(f"Fare Distribution (up to 150; max={df_clean['fare'].max():.2f})")
axes[1, 1].set_xlabel("Fare (GBP)")
axes[1, 1].set_ylabel("Passengers")

plt.tight_layout()
plt.show()`,
    },
    {
      id: 'cell-insights-md',
      section: '8. Key Findings',
      cell_type: 'markdown',
      source: `## 8. Three Analytical Questions & Data-Backed Answers

All numbers below are computed directly from \`df_clean\` at runtime (zero hardcoded statistics).`,
    },
    {
      id: 'cell-insights',
      section: '8. Key Findings',
      cell_type: 'code',
      source: `# 8. Programmatically answer the three core analytical questions
sex_lookup = sex_stats.assign(sex_key=sex_stats["sex"].astype(str)).set_index("sex_key")
if {"female", "male"}.issubset(sex_lookup.index):
    f_rate = float(sex_lookup.loc["female", "survival_rate"])
    m_rate = float(sex_lookup.loc["male", "survival_rate"])
    f_srv, f_tot = int(sex_lookup.loc["female", "survivors"]), int(sex_lookup.loc["female", "passengers"])
    m_srv, m_tot = int(sex_lookup.loc["male", "survivors"]), int(sex_lookup.loc["male", "passengers"])
    ratio_str = f"{f_rate / m_rate:.2f}x" if m_rate > 0 else "N/A"
    print("Q1: Did women survive more often than men?")
    print(
        f"A1: Female survival was {f_rate:.1f}% ({f_srv}/{f_tot}) vs. male survival at "
        f"{m_rate:.1f}% ({m_srv}/{m_tot}), a difference of {f_rate - m_rate:+.1f} percentage points "
        f"({ratio_str})."
    )

class_lookup = class_stats.set_index("pclass")
if {1, 2, 3}.issubset(class_lookup.index):
    c1 = float(class_lookup.loc[1, "survival_rate"])
    c2 = float(class_lookup.loc[2, "survival_rate"])
    c3 = float(class_lookup.loc[3, "survival_rate"])
    c_ratio = f"{c1 / c3:.2f}x" if c3 > 0 else "N/A"
    print("\\nQ2: Did passenger class affect survival?")
    print(
        f"A2: 1st Class: {c1:.1f}%, 2nd Class: {c2:.1f}%, 3rd Class: {c3:.1f}%. "
        f"1st Class exceeded 3rd Class by {c1 - c3:+.1f} percentage points ({c_ratio})."
    )

best_age = age_stats.loc[age_stats["survival_rate"].idxmax()]
worst_age = age_stats.loc[age_stats["survival_rate"].idxmin()]
print("\\nQ3: Was age related to survival?")
print(
    f"A3: Highest survival was in '{best_age['age_group']}' at {best_age['survival_rate']:.1f}% "
    f"({int(best_age['survivors'])}/{int(best_age['passengers'])}), while lowest was "
    f"'{worst_age['age_group']}' at {worst_age['survival_rate']:.1f}% "
    f"({int(worst_age['survivors'])}/{int(worst_age['passengers'])}), a spread of "
    f"{best_age['survival_rate'] - worst_age['survival_rate']:.1f} percentage points."
)
print(
    f"    Mean age of survivors: {df_clean.loc[df_clean['survived'] == 1, 'age'].mean():.1f} yrs | "
    f"Non-survivors: {df_clean.loc[df_clean['survived'] == 0, 'age'].mean():.1f} yrs."
)`,
    },
    {
      id: 'cell-conclusion-md',
      section: '9. Conclusion',
      cell_type: 'markdown',
      source: `## 9. Final Conclusion

- **Cleaning preserved passenger records:** Imputing missing \`age\` values by \`(pclass, sex)\` median and \`embarked\` by mode — while dropping only the sparse \`deck\` column — eliminated missing values without blindly discarding passenger rows.
- **Gender and passenger class were the strongest survival divides:** Women survived at a substantially higher rate than men, and first-class passengers survived at a substantially higher rate than second- and third-class passengers.
- **Age mattered, especially for children, with smaller counts in older brackets:** Children showed elevated survival relative to older adults, though smaller counts in the Senior group mean its rate should be interpreted with caution.
- **Duplicate records caveat:** Because the Seaborn Titanic subset omits unique passenger identifiers, duplicate rows were documented rather than removed automatically.
- **Next steps:** For predictive modeling, engineer titles (from \`Name\` when available in Kaggle format), flag solo travelers (\`family_size == 1\`), and avoid fitting imputers on test data to prevent leakage.`,
    },
  ];
}

export function buildNotebookJson(fileName = 'titanic.csv', schemaKind: SchemaKind = 'seaborn'): JupyterNotebookJson {
  const cells = buildNotebookCells(fileName, schemaKind);
  return {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        display_name: 'Python 3 (ipykernel)',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.11.0',
        mimetype: 'text/x-python',
        file_extension: '.py',
        pygments_lexer: 'ipython3',
        codemirror_mode: { name: 'ipython', version: 3 },
        nbconvert_exporter: 'python',
      },
    },
    cells: cells.map((cell) =>
      cell.cell_type === 'code'
        ? {
            id: cell.id,
            cell_type: 'code',
            metadata: {},
            execution_count: null,
            outputs: [],
            source: toSourceLines(cell.source),
          }
        : {
            id: cell.id,
            cell_type: 'markdown',
            metadata: {},
            source: toSourceLines(cell.source),
          },
    ),
  };
}

export function buildPlainPythonScript(fileName = 'titanic.csv', schemaKind: SchemaKind = 'seaborn'): string {
  const cells = buildNotebookCells(fileName, schemaKind);
  return cells
    .filter((c) => c.cell_type === 'code')
    .map((c) => `# %% ${c.section}\n${c.source.trim()}`)
    .join('\n\n\n');
}

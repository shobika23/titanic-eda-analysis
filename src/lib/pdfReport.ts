import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AiNarrative, CleaningResult, EdaResults, ParsedDataset } from '../types/eda';
import { formatCurrency, formatInt, formatNum, formatPct } from './stats';

const NAVY: [number, number, number] = [10, 29, 55];
const NAVY_MID: [number, number, number] = [15, 45, 89];
const STEEL: [number, number, number] = [59, 110, 165];
const SLATE_TEXT: [number, number, number] = [30, 41, 59];
const MUTED: [number, number, number] = [100, 116, 139];
const BORDER: [number, number, number] = [203, 213, 225];
const LIGHT_BG: [number, number, number] = [247, 249, 252];

interface PdfBarItem {
  label: string;
  value: number;
  detail: string;
  highlight?: boolean;
}

function pdfText(text: string): string {
  return text.replace(/\u2212/g, '-').replace(/\u2026/g, '...');
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  const record = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return record.lastAutoTable?.finalY ?? fallback;
}

export function exportProjectReportPdf(params: {
  dataset: ParsedDataset;
  cleaning: CleaningResult;
  eda: EdaResults;
  narrative: AiNarrative | null;
}): void {
  const { dataset, cleaning, eda, narrative } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageW - margin * 2;
  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 18) {
      doc.addPage();
      y = 20;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(16);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(...NAVY);
    doc.text(title, margin, y);
    y += 2;
    doc.setDrawColor(...NAVY_MID);
    doc.setLineWidth(0.45);
    doc.line(margin, y, pageW - margin, y);
    y += 5.5;
  };

  const drawParagraph = (text: string, fontSize = 9.6, color: [number, number, number] = SLATE_TEXT) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(pdfText(text), contentW) as string[];
    const blockH = lines.length * (fontSize * 0.44) + 2;
    ensureSpace(blockH);
    doc.text(lines, margin, y);
    y += blockH;
  };

  const drawHorizontalBarChart = (title: string, items: PdfBarItem[], maxVal = 100, suffix = '%') => {
    const rowH = 7.2;
    const totalH = 12 + items.length * rowH + 4;
    ensureSpace(totalH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text(title, margin, y);
    y += 4.5;

    const labelW = 34;
    const valueW = 28;
    const trackW = contentW - labelW - valueW - 4;

    for (const item of items) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...SLATE_TEXT);
      doc.text(item.label, margin, y + 4);

      doc.setFillColor(232, 240, 248);
      doc.rect(margin + labelW, y + 0.8, trackW, 4.4, 'F');

      const clamped = Math.max(0, Math.min(maxVal, item.value));
      const fillW = maxVal > 0 ? (clamped / maxVal) * trackW : 0;
      const fillColor = item.highlight ? NAVY_MID : STEEL;
      doc.setFillColor(...fillColor);
      doc.rect(margin + labelW, y + 0.8, fillW, 4.4, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...NAVY);
      const valText = `${item.value.toFixed(1)}${suffix} (${item.detail})`;
      doc.text(valText, margin + labelW + trackW + 3, y + 4);
      y += rowH;
    }
    y += 3;
  };

  // Cover Header Banner
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 48, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(200, 217, 236);
  doc.text('InternCircle  |  Project 01 — Final Analytical Report', margin, 15);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  doc.setTextColor(255, 255, 255);
  doc.text('Exploratory Data Analysis on Titanic', margin, 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  const generatedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const modeNote = cleaning.anyStepEnabled ? 'Cleaned dataset active' : 'Raw dataset active';
  doc.text(`Source: ${dataset.fileName}  ·  ${modeNote}  ·  Generated ${generatedDate}`, margin, 36);
  doc.text('Computed from live dataset values (no hardcoded statistics)', margin, 42);

  // KPI strip below cover
  y = 56;
  const kpis = [
    { label: 'Total Passengers', value: formatInt(eda.total) },
    { label: 'Survivors', value: formatInt(eda.survivors) },
    { label: 'Non-Survivors', value: formatInt(eda.nonSurvivors) },
    { label: 'Overall Survival Rate', value: formatPct(eda.survivalRate, 1) },
  ];
  const cardW = (contentW - 9) / 4;
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardW + 3);
    doc.setFillColor(...LIGHT_BG);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.rect(x, y, cardW, 18, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(kpi.label, x + 3.5, y + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...NAVY);
    doc.text(kpi.value, x + 3.5, y + 13.8);
  });
  y += 23;

  // 1. Project Introduction
  drawSectionHeading('1. Project Introduction');
  drawParagraph(
    'This report presents a complete Exploratory Data Analysis (EDA) of the Titanic passenger dataset, completed in accordance with the InternCircle Project 01 learner guide. The study inspects raw passenger records, handles missing data and type inconsistencies transparently, compares survival rates across demographic and socioeconomic dimensions, and summarizes key numerical findings.',
  );

  // 2. Objective
  drawSectionHeading('2. Objective');
  drawParagraph(
    'Load and validate the Titanic dataset, diagnose data quality issues (missing values, duplicates, and data types), apply principled cleaning steps without blindly removing passenger rows, calculate survival patterns across gender, passenger class, age group, family size, and embarkation port, and present reproducible findings supported by visualizations and an executable Python Pandas notebook.',
  );

  // 3. Dataset Description
  drawSectionHeading('3. Dataset Description');
  drawParagraph(
    `The loaded file (${dataset.fileName}) contains ${formatInt(cleaning.before.rows)} raw rows and ${formatInt(cleaning.before.cols)} columns (${formatInt(cleaning.before.totalCells)} total cells). After the active cleaning configuration, the working table contains ${formatInt(cleaning.after.rows)} rows and ${formatInt(cleaning.after.cols)} columns with ${formatPct(cleaning.after.completenessPct, 2)} cell completeness.`,
  );

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Column', 'Raw Type', 'Non-Null', 'Missing', 'Missing %', 'Unique', 'Sample']],
    body: cleaning.before.columns.map((c) => [
      c.name,
      c.dtype,
      formatInt(c.nonNull),
      formatInt(c.missing),
      formatPct(c.missingPct, 1),
      formatInt(c.unique),
      c.sample,
    ]),
    styles: { fontSize: 8, cellPadding: 2, textColor: SLATE_TEXT, lineColor: BORDER, lineWidth: 0.2 },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: LIGHT_BG },
  });
  y = getLastTableY(doc, y) + 4;

  // 4. Tools and Technologies
  drawSectionHeading('4. Tools and Technologies');
  drawParagraph(
    'Interactive Dashboard: React, TypeScript, Tailwind CSS, Recharts, PapaParse (CSV parsing), and jsPDF (PDF export). All live browser calculations execute in JavaScript using Pandas-equivalent statistical logic (sample standard deviation with ddof=1, linear-interpolation quantiles, grouped median imputation, and mode imputation). Optional natural-language explanations are generated server-side via Express and the Gemini API (gemini-4-hydrogen).',
  );
  drawParagraph(
    'Reproducible Python Workflow: Because this runtime environment does not include Pandas, an independent, executable Jupyter Notebook (.ipynb) is provided alongside the dashboard using Python 3, Pandas, NumPy, Matplotlib, and Seaborn. JavaScript processing is never mislabeled as Pandas execution.',
  );

  // 5. Data Inspection
  drawSectionHeading('5. Data Inspection');
  drawParagraph(
    `Raw dataset inspection mirrors df.shape (${cleaning.before.rows}, ${cleaning.before.cols}), df.info(), df.describe(), df.isna().sum() (${formatInt(cleaning.before.totalMissingCells)} missing cells total), and df.duplicated().sum() (${formatInt(cleaning.before.duplicateCount)} exact duplicate rows, ${formatPct(cleaning.before.duplicatePct, 1)} of rows).`,
  );

  if (cleaning.before.numericDescribe.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Numeric Column', 'Count', 'Mean', 'Std', 'Min', '25%', '50%', '75%', 'Max']],
      body: cleaning.before.numericDescribe.map((d) => [
        d.column,
        formatInt(d.count),
        formatNum(d.mean, 2),
        formatNum(d.std, 2),
        formatNum(d.min, 2),
        formatNum(d.q25, 2),
        formatNum(d.q50, 2),
        formatNum(d.q75, 2),
        formatNum(d.max, 2),
      ]),
      styles: { fontSize: 7.8, cellPadding: 2, textColor: SLATE_TEXT, lineColor: BORDER, lineWidth: 0.2 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: LIGHT_BG },
    });
    y = getLastTableY(doc, y) + 4;
  }

  // 6. Data Cleaning Methods
  drawSectionHeading('6. Data Cleaning Methods');
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Metric', 'Before Cleaning', 'After Cleaning', 'Change']],
    body: [
      [
        'Rows',
        formatInt(cleaning.before.rows),
        formatInt(cleaning.after.rows),
        String(cleaning.after.rows - cleaning.before.rows),
      ],
      [
        'Columns',
        formatInt(cleaning.before.cols),
        formatInt(cleaning.after.cols),
        String(cleaning.after.cols - cleaning.before.cols),
      ],
      [
        'Missing Cells',
        formatInt(cleaning.before.totalMissingCells),
        formatInt(cleaning.after.totalMissingCells),
        String(cleaning.after.totalMissingCells - cleaning.before.totalMissingCells),
      ],
      [
        'Completeness',
        formatPct(cleaning.before.completenessPct, 2),
        formatPct(cleaning.after.completenessPct, 2),
        `${(cleaning.after.completenessPct - cleaning.before.completenessPct) >= 0 ? '+' : ''}${(cleaning.after.completenessPct - cleaning.before.completenessPct).toFixed(2)} pp`,
      ],
      [
        'Duplicate Rows',
        formatInt(cleaning.before.duplicateCount),
        formatInt(cleaning.after.duplicateCount),
        cleaning.duplicatesRemoved > 0 ? `-${cleaning.duplicatesRemoved}` : 'Retained (not dropped blindly)',
      ],
    ],
    styles: { fontSize: 8.4, cellPadding: 2.3, textColor: SLATE_TEXT, lineColor: BORDER, lineWidth: 0.2 },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: LIGHT_BG },
  });
  y = getLastTableY(doc, y) + 3.5;

  const cleanNotes: string[] = [];
  if (cleaning.ageColumn) {
    cleanNotes.push(
      `Age imputation: ${cleaning.ageFilledTotal > 0 ? `Filled ${formatInt(cleaning.ageFilledTotal)} missing values in '${cleaning.ageColumn}'` : `Identified missing values in '${cleaning.ageColumn}' (imputation currently off)`} using the median age within each (Pclass, Sex) subgroup to respect class- and gender-specific age distributions.`,
    );
  }
  if (cleaning.embarkedColumn && cleaning.embarkedMode) {
    cleanNotes.push(
      `Embarkation imputation: Mode is '${cleaning.embarkedMode}'. ${cleaning.embarkedFilledTotal > 0 ? `Filled ${formatInt(cleaning.embarkedFilledTotal)} missing values.` : 'Imputation not currently applied or zero missing values.'}`,
    );
  }
  if (cleaning.droppedColumn && cleaning.droppedReason) {
    cleanNotes.push(`Sparse column removal: ${cleaning.droppedReason}`);
  }
  cleanNotes.push(
    `Duplicate records: ${formatInt(cleaning.duplicatesFound)} exact duplicate rows detected. ${cleaning.duplicatesRemoved > 0 ? `User explicitly removed ${formatInt(cleaning.duplicatesRemoved)} rows.` : 'Rows were retained so distinct passengers lacking unique IDs are not discarded blindly.'}`,
  );
  drawParagraph(cleanNotes.join(' '));

  // 7. Exploratory Data Analysis
  drawSectionHeading('7. Exploratory Data Analysis');
  const edaRows: string[][] = [];
  eda.byGender.forEach((g) =>
    edaRows.push(['Gender', g.label, formatInt(g.total), formatInt(g.survived), formatInt(g.nonSurvived), formatPct(g.survivalRate, 1)]),
  );
  eda.byClass.forEach((c) =>
    edaRows.push(['Class', c.label, formatInt(c.total), formatInt(c.survived), formatInt(c.nonSurvived), formatPct(c.survivalRate, 1)]),
  );
  eda.byAgeGroup.forEach((a) =>
    edaRows.push(['Age Group', `${a.label} (${a.rangeLabel})`, formatInt(a.total), formatInt(a.survived), formatInt(a.nonSurvived), formatPct(a.survivalRate, 1)]),
  );
  eda.byEmbarked.forEach((e) =>
    edaRows.push(['Embarkation', e.label, formatInt(e.total), formatInt(e.survived), formatInt(e.nonSurvived), formatPct(e.survivalRate, 1)]),
  );

  if (edaRows.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Dimension', 'Category', 'Passengers', 'Survived', 'Non-Survived', 'Survival Rate']],
      body: edaRows,
      styles: { fontSize: 8.1, cellPadding: 2, textColor: SLATE_TEXT, lineColor: BORDER, lineWidth: 0.2 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: LIGHT_BG },
    });
    y = getLastTableY(doc, y) + 3.5;
  }

  if (eda.ageStats.count > 0 || eda.fareStats.count > 0) {
    drawParagraph(
      `Distributions: Age (n=${formatInt(eda.ageStats.count)}) averages ${formatNum(eda.ageStats.mean, 1)} years (median ${formatNum(eda.ageStats.median, 1)}, range ${formatNum(eda.ageStats.min, 1)}–${formatNum(eda.ageStats.max, 1)}). Fare (n=${formatInt(eda.fareStats.count)}) is right-skewed with mean ${formatCurrency(eda.fareStats.mean)} vs. median ${formatCurrency(eda.fareStats.median)} (IQR ${formatCurrency(eda.fareStats.q25)}–${formatCurrency(eda.fareStats.q75)}, max ${formatCurrency(eda.fareStats.max)}, ${formatInt(eda.fareStats.zeroCount)} zero-fare entries).`,
    );
  }

  // 8. Visualizations (crisp vector bar charts)
  drawSectionHeading('8. Visualizations');
  if (eda.byGender.length > 0) {
    drawHorizontalBarChart(
      'Survival Rate by Gender (%)',
      eda.byGender.map((g, i) => ({
        label: g.label,
        value: g.survivalRate,
        detail: `${g.survived}/${g.total}`,
        highlight: i === 0,
      })),
    );
  }
  if (eda.byClass.length > 0) {
    drawHorizontalBarChart(
      'Survival Rate by Passenger Class (%)',
      eda.byClass.map((c, i) => ({
        label: c.label,
        value: c.survivalRate,
        detail: `${c.survived}/${c.total}`,
        highlight: i === 0,
      })),
    );
  }
  const ageChartItems = eda.byAgeGroup.filter((a) => a.total > 0);
  if (ageChartItems.length > 0) {
    const topAge = Math.max(...ageChartItems.map((a) => a.survivalRate));
    drawHorizontalBarChart(
      'Survival Rate by Age Group — pd.cut() Bands (%)',
      ageChartItems.map((a) => ({
        label: `${a.label} (${a.rangeLabel})`,
        value: a.survivalRate,
        detail: `${a.survived}/${a.total}`,
        highlight: a.survivalRate === topAge,
      })),
    );
  }
  if (eda.byEmbarked.length > 0) {
    drawHorizontalBarChart(
      'Survival Rate by Embarkation Port (%)',
      eda.byEmbarked.map((e, i) => ({
        label: e.label,
        value: e.survivalRate,
        detail: `${e.survived}/${e.total}`,
        highlight: i === 0,
      })),
    );
  }

  // 9. Three Major Findings
  drawSectionHeading('9. Three Major Findings');
  for (const f of eda.findings) {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(...NAVY);
    doc.text(`${f.number}. ${f.question}`, margin, y);
    y += 4.6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...STEEL);
    doc.text(pdfText(`${f.headlineResult}  (${f.comparisonMetric} — ${f.comparisonSublabel})`), margin, y);
    y += 4.2;
    drawParagraph(f.explanation, 9.2);
    y += 1.5;
  }

  if (narrative) {
    drawSectionHeading('9b. Optional AI-Assisted Narrative Summary');
    drawParagraph(
      `Generated via Gemini (${narrative.model}) strictly from the aggregated statistics above on ${new Date(narrative.generatedAt).toLocaleString('en-US')}.`,
      8.5,
      MUTED,
    );
    drawParagraph(narrative.executiveSummary, 9.2);
    drawParagraph(narrative.methodologyNote, 8.9, MUTED);
  }

  // 10. Conclusion
  drawSectionHeading('10. Conclusion');
  const subgroupSentence =
    eda.strongestSubgroup && eda.weakestSubgroup
      ? ` Combining gender and class reveals the widest divide: ${eda.strongestSubgroup.label} passengers survived at ${formatPct(eda.strongestSubgroup.rate, 1)} (${eda.strongestSubgroup.survived}/${eda.strongestSubgroup.total}), compared with ${eda.weakestSubgroup.label} passengers at ${formatPct(eda.weakestSubgroup.rate, 1)} (${eda.weakestSubgroup.survived}/${eda.weakestSubgroup.total}).`
      : '';
  drawParagraph(
    `Across ${formatInt(eda.withSurvival)} passengers with recorded outcomes, ${formatInt(eda.survivors)} survived (${formatPct(eda.survivalRate, 1)}) and ${formatInt(eda.nonSurvivors)} did not (${formatPct(eda.nonSurvivalRate, 1)}). Structured cleaning eliminated sparse or missing fields without sacrificing whole passenger rows.${subgroupSentence} As with any observational EDA, these associations highlight historical evacuation and access patterns rather than proving isolated causal effects.`,
  );

  // Add running footer & page numbers to every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text('Titanic Exploratory Data Analysis · InternCircle Project 01', margin, pageH - 7.5);
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 7.5, { align: 'right' });
  }

  const baseName = dataset.fileName.replace(/\.csv$/i, '').replace(/[^a-z0-9_-]+/gi, '_');
  doc.save(`${baseName || 'titanic'}_eda_report.pdf`);
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_CLEANING_CONFIG,
  type AiNarrative,
  type CleaningConfig,
  type ParsedDataset,
  type SectionId,
} from './types/eda';
import { exportRowsToCsv, parseCsvText } from './lib/csvParser';
import { buildAiPayload, cleanDataset, computeEda } from './lib/edaEngine';
import { buildNotebookJson } from './lib/notebookBuilder';
import { downloadBlob } from './lib/stats';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { HomeDashboard } from './components/sections/HomeDashboard';
import { DatasetUpload } from './components/sections/DatasetUpload';
import { DataInspection } from './components/sections/DataInspection';
import { DataCleaning } from './components/sections/DataCleaning';
import { ExploratoryAnalysis } from './components/sections/ExploratoryAnalysis';
import { KeyInsights } from './components/sections/KeyInsights';
import { VisualAnalytics } from './components/sections/VisualAnalytics';
import { FinalReport } from './components/sections/FinalReport';
import { PythonNotebook } from './components/sections/PythonNotebook';

const VALID_SECTIONS = new Set<SectionId>(NAV_ITEMS.map((n) => n.id));

function readSectionFromHash(): SectionId {
  const hash = window.location.hash.replace(/^#/, '') as SectionId;
  return VALID_SECTIONS.has(hash) ? hash : 'home';
}

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>(() => readSectionFromHash());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dataset, setDataset] = useState<ParsedDataset | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [cleaningConfig, setCleaningConfig] = useState<CleaningConfig>(DEFAULT_CLEANING_CONFIG);

  const [narrative, setNarrative] = useState<AiNarrative | null>(null);
  const [narrativeLoading, setNarrativeLoading] = useState(false);
  const [narrativeError, setNarrativeError] = useState<string | null>(null);

  const navigate = useCallback((id: SectionId) => {
    setActiveSection(id);
    if (window.location.hash !== `#${id}`) {
      window.history.replaceState(null, '', `#${id}`);
    }
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveSection(readSectionFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const loadSampleDataset = useCallback(async (variant: 'seaborn' | 'kaggle', isBoot = false) => {
    const url = variant === 'seaborn' ? '/data/titanic.csv' : '/data/titanic_kaggle.csv';
    const fileName = variant === 'seaborn' ? 'titanic.csv' : 'titanic_kaggle.csv';
    setUploadError(null);
    if (isBoot) {
      setInitialLoading(true);
      setBootError(null);
    } else {
      setLoadingSample(variant);
    }
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Could not load sample dataset (${res.status} ${res.statusText}).`);
      }
      const text = await res.text();
      const parsed = parseCsvText(text, fileName);
      setDataset(parsed);
      setCleaningConfig(DEFAULT_CLEANING_CONFIG);
      setNarrative(null);
      setNarrativeError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load sample CSV.';
      if (isBoot) setBootError(msg);
      else setUploadError(msg);
    } finally {
      setInitialLoading(false);
      setLoadingSample(null);
    }
  }, []);

  useEffect(() => {
    void loadSampleDataset('seaborn', true);
  }, [loadSampleDataset]);

  const handleUploadFile = useCallback((file: File) => {
    setUploadError(null);
    if (!file.name.toLowerCase().endsWith('.csv') && file.type && !file.type.includes('csv') && !file.type.includes('text')) {
      setUploadError('Please select a valid .csv file.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('File exceeds the 15 MB browser upload limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const parsed = parseCsvText(text, file.name);
        setDataset(parsed);
        setCleaningConfig(DEFAULT_CLEANING_CONFIG);
        setNarrative(null);
        setNarrativeError(null);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Could not parse the uploaded CSV file.');
      }
    };
    reader.onerror = () => {
      setUploadError('Failed to read the selected file.');
    };
    reader.readAsText(file);
  }, []);

  const handleChangeCleaningConfig = useCallback((next: CleaningConfig) => {
    setCleaningConfig(next);
    setNarrative(null);
    setNarrativeError(null);
  }, []);

  const cleaning = useMemo(() => {
    if (!dataset) return null;
    return cleanDataset(dataset.headers, dataset.rows, dataset.mapping, cleaningConfig);
  }, [dataset, cleaningConfig]);

  const eda = useMemo(() => {
    if (!cleaning) return null;
    return computeEda(cleaning.rows, cleaning.mapping);
  }, [cleaning]);

  const handleDownloadRawCsv = useCallback(() => {
    if (!dataset) return;
    const csv = exportRowsToCsv(dataset.headers, dataset.rows);
    downloadBlob(csv, dataset.fileName || 'titanic.csv', 'text/csv;charset=utf-8');
  }, [dataset]);

  const handleDownloadCleanedCsv = useCallback(() => {
    if (!dataset || !cleaning) return;
    const base = dataset.fileName.replace(/\.csv$/i, '') || 'titanic';
    const csv = exportRowsToCsv(cleaning.headers, cleaning.rows);
    downloadBlob(csv, `${base}_cleaned.csv`, 'text/csv;charset=utf-8');
  }, [dataset, cleaning]);

  const handleDownloadNotebook = useCallback(() => {
    const fileName = dataset?.fileName ?? 'titanic.csv';
    const schemaKind = dataset?.schemaKind ?? 'seaborn';
    const nb = buildNotebookJson(fileName, schemaKind);
    downloadBlob(
      JSON.stringify(nb, null, 2),
      'titanic_eda_interncircle_project01.ipynb',
      'application/x-ipynb+json;charset=utf-8',
    );
  }, [dataset]);

  const handleGenerateNarrative = useCallback(async () => {
    if (!dataset || !cleaning || !eda) return;
    setNarrativeLoading(true);
    setNarrativeError(null);
    try {
      const payload = buildAiPayload(dataset.fileName, cleaning.anyStepEnabled, cleaning, eda);
      const response = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(50000),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        model?: string;
        generatedAt?: string;
        narrative?: Omit<AiNarrative, 'model' | 'generatedAt'>;
      };
      if (!response.ok || !data.narrative) {
        throw new Error(data.error || `Server returned ${response.status}.`);
      }
      setNarrative({
        model: data.model ?? 'gemini-4-hydrogen',
        generatedAt: data.generatedAt ?? new Date().toISOString(),
        ...data.narrative,
      });
    } catch (err) {
      setNarrativeError(
        err instanceof Error ? err.message : 'Unable to reach the explanation endpoint.',
      );
    } finally {
      setNarrativeLoading(false);
    }
  }, [dataset, cleaning, eda]);

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-slate-900">
      <Sidebar
        active={activeSection}
        onSelect={navigate}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        datasetName={dataset?.fileName ?? null}
        rowCount={cleaning?.after.rows ?? 0}
        colCount={cleaning?.after.cols ?? 0}
        cleaningEnabled={cleaning?.anyStepEnabled ?? false}
      />

      <div className="lg:pl-64 min-h-screen flex flex-col print-full">
        <TopBar
          active={activeSection}
          onOpenMobile={() => setMobileMenuOpen(true)}
          onNavigateUpload={() => navigate('upload')}
          onNavigateHome={() => navigate('home')}
        />

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 print-full">
          {initialLoading ? (
            <div className="space-y-6" aria-busy="true" aria-label="Loading Titanic dataset">
              <div className="h-[260px] bg-white border border-slate-200 rounded-lg p-8 flex flex-col justify-between">
                <div className="space-y-3 max-w-xl">
                  <div className="h-4 bg-slate-100 rounded w-48" />
                  <div className="h-9 bg-slate-100 rounded w-96 max-w-full" />
                  <div className="h-4 bg-slate-100 rounded w-full" />
                </div>
                <div className="h-10 bg-slate-100 rounded w-40" />
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-28 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                    <div className="h-3.5 bg-slate-100 rounded w-24" />
                    <div className="h-7 bg-slate-100 rounded w-20" />
                  </div>
                ))}
              </div>
            </div>
          ) : bootError || !dataset || !cleaning || !eda ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-xl mx-auto text-center space-y-4">
              <h1 className="text-xl font-bold text-slate-900">Unable to load bundled dataset</h1>
              <p className="text-sm text-slate-600">{bootError ?? 'No dataset is currently loaded.'}</p>
              <button
                type="button"
                onClick={() => void loadSampleDataset('seaborn', true)}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0F2D59] hover:bg-[#163D73] rounded-md"
              >
                Retry Loading Sample
              </button>
            </div>
          ) : (
            <>
              {activeSection === 'home' ? (
                <HomeDashboard
                  dataset={dataset}
                  cleaning={cleaning}
                  eda={eda}
                  onNavigate={navigate}
                  onDownloadNotebook={handleDownloadNotebook}
                />
              ) : null}

              {activeSection === 'upload' ? (
                <DatasetUpload
                  dataset={dataset}
                  cleaning={cleaning}
                  loadingSample={loadingSample}
                  uploadError={uploadError}
                  onUploadFile={handleUploadFile}
                  onLoadSample={(v) => void loadSampleDataset(v)}
                  onDownloadRawCsv={handleDownloadRawCsv}
                />
              ) : null}

              {activeSection === 'inspection' ? (
                <DataInspection dataset={dataset} cleaning={cleaning} />
              ) : null}

              {activeSection === 'cleaning' ? (
                <DataCleaning
                  cleaning={cleaning}
                  config={cleaningConfig}
                  onChangeConfig={handleChangeCleaningConfig}
                  onDownloadCleanedCsv={handleDownloadCleanedCsv}
                />
              ) : null}

              {activeSection === 'eda' ? (
                <ExploratoryAnalysis
                  cleaning={cleaning}
                  eda={eda}
                  onNavigateUpload={() => navigate('upload')}
                />
              ) : null}

              {activeSection === 'insights' ? (
                <KeyInsights
                  cleaning={cleaning}
                  eda={eda}
                  narrative={narrative}
                  narrativeLoading={narrativeLoading}
                  narrativeError={narrativeError}
                  onGenerateNarrative={() => void handleGenerateNarrative()}
                />
              ) : null}

              {activeSection === 'analytics' ? <VisualAnalytics cleaning={cleaning} /> : null}

              {activeSection === 'report' ? (
                <FinalReport
                  dataset={dataset}
                  cleaning={cleaning}
                  eda={eda}
                  narrative={narrative}
                />
              ) : null}

              {activeSection === 'notebook' ? (
                <PythonNotebook
                  dataset={dataset}
                  onDownloadNotebook={handleDownloadNotebook}
                  onDownloadRawCsv={handleDownloadRawCsv}
                />
              ) : null}
            </>
          )}
        </main>

        <footer className="no-print border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4 text-[12px] text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>Titanic Exploratory Data Analysis · InternCircle Project 01</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => navigate('notebook')} className="hover:text-slate-900">
              Python Notebook (.ipynb)
            </button>
            <button type="button" onClick={() => navigate('report')} className="hover:text-slate-900">
              Final Report (PDF)
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

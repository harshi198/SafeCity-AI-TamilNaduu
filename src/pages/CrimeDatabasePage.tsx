import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Filter,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  CRIME_DATABASE_AUDIT_SUMMARY,
  INITIAL_CRIME_DATABASE_STATE,
  TN_STATE_REFERENCE_2023,
} from '../data/crimeDatabaseSeed';
import {
  AnnualCrimeStatistic,
  CrimeClassification,
  CrimeDatabaseVerificationStatus,
} from '../types/crimeDatabase';
import { FirestoreSyncPanel } from '../components/FirestoreSyncPanel';
import { auth } from '../lib/firebase';
import { saveStatisticToFirestore } from '../services/crimeFirestoreService';

const STORAGE_KEY = 'safecity_tn_crime_db_v2';

type ActiveTab = 'audit' | 'statistics' | 'units' | 'categories' | 'sources' | 'import';

interface ParsedCsvRow {
  rowNumber: number;
  record: AnnualCrimeStatistic | null;
  errors: string[];
  raw: Record<string, string>;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseNullableNumber(raw: string | undefined): { value: number | null; valid: boolean } {
  if (raw === undefined) return { value: null, valid: true };
  const cleaned = raw.trim().replace(/,/g, '');
  if (
    cleaned === '' ||
    cleaned.toLowerCase() === 'null' ||
    cleaned.toLowerCase() === 'na' ||
    cleaned.toLowerCase() === 'n/a' ||
    cleaned.toLowerCase() === 'n/c' ||
    cleaned === '-'
  ) {
    return { value: null, valid: true };
  }
  const num = Number(cleaned);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
    return { value: null, valid: false };
  }
  return { value: num, valid: true };
}

function csvEscape(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function statusBadgeClass(status: CrimeDatabaseVerificationStatus): string {
  switch (status) {
    case 'Verified – Source Value Checked':
    case 'Verified – Official Source':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Verified – Manually Confirmed':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    case 'Pending – Requires Manual Review':
    case 'Corrected – Pending Review':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Missing – Not Reported':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    case 'Incorrect – Source Mismatch':
      return 'bg-red-50 text-red-800 border-red-200';
    case 'Imported – Unverified CSV':
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

export function CrimeDatabasePage() {
  const [statistics, setStatistics] = useState<AnnualCrimeStatistic[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to official seed
    }
    return INITIAL_CRIME_DATABASE_STATE.statistics;
  });

  const { units, categories, sources } = INITIAL_CRIME_DATABASE_STATE;

  const [activeTab, setActiveTab] = useState<ActiveTab>('audit');
  const [searchQuery, setSearchQuery] = useState('');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [classificationFilter, setClassificationFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [verificationFilter, setVerificationFilter] = useState<string>('all');

  // Edit modal state
  const [editingRow, setEditingRow] = useState<AnnualCrimeStatistic | null>(null);
  const [editCases, setEditCases] = useState('');
  const [editVictims, setEditVictims] = useState('');
  const [editPopulation, setEditPopulation] = useState('');
  const [editRate, setEditRate] = useState('');
  const [editTable, setEditTable] = useState('');
  const [editStatus, setEditStatus] = useState<CrimeDatabaseVerificationStatus>('Corrected – Pending Review');
  const [editNotes, setEditNotes] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // CSV Import state
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [parsedCsvRows, setParsedCsvRows] = useState<ParsedCsvRow[]>([]);
  const [csvImportError, setCsvImportError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(statistics));
    } catch {
      // Ignore storage quota errors
    }
  }, [statistics]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 4000);
  };

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredStats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return statistics.filter((row) => {
      if (unitFilter !== 'all' && row.reportingUnitId !== unitFilter) return false;
      if (categoryFilter !== 'all' && row.categoryId !== categoryFilter) return false;
      if (classificationFilter !== 'all' && row.classification !== classificationFilter) return false;
      if (yearFilter !== 'all' && String(row.year) !== yearFilter) return false;
      if (verificationFilter !== 'all' && row.verificationStatus !== verificationFilter) return false;
      if (q) {
        const unitName = unitMap.get(row.reportingUnitId)?.name.toLowerCase() ?? '';
        const catName = categoryMap.get(row.categoryId)?.name.toLowerCase() ?? '';
        const hay = `${unitName} ${catName} ${row.tableNumber} ${row.reportName} ${row.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    statistics,
    unitFilter,
    categoryFilter,
    classificationFilter,
    yearFilter,
    verificationFilter,
    searchQuery,
    unitMap,
    categoryMap,
  ]);

  const ncNullCount = useMemo(
    () => statistics.filter((r) => r.registeredCases === null).length,
    [statistics]
  );

  const openEditModal = (row: AnnualCrimeStatistic) => {
    setEditingRow(row);
    setEditCases(row.registeredCases === null ? '' : String(row.registeredCases));
    setEditVictims(row.victims === null ? '' : String(row.victims));
    setEditPopulation(row.populationLakhs === null ? '' : String(row.populationLakhs));
    setEditRate(row.crimeRate === null ? '' : String(row.crimeRate));
    setEditTable(row.tableNumber);
    setEditStatus('Corrected – Pending Review');
    setEditNotes(row.notes ?? '');
    setEditAuthor(row.correctedBy ?? '');
    setEditError(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;

    const c = parseNullableNumber(editCases);
    const v = parseNullableNumber(editVictims);
    const p = parseNullableNumber(editPopulation);
    const r = parseNullableNumber(editRate);

    if (!c.valid || !v.valid || !p.valid || !r.valid) {
      setEditError('Numeric fields must be non-negative numbers, or left blank/N/C for missing data.');
      return;
    }

    const now = new Date().toISOString();
    const updatedRow: AnnualCrimeStatistic = {
      ...editingRow,
      registeredCases: c.value,
      victims: v.value,
      populationLakhs: p.value,
      crimeRate: r.value,
      tableNumber: editTable.trim() || editingRow.tableNumber,
      verificationStatus: editStatus,
      notes: editNotes.trim() || undefined,
      correctedBy: editAuthor.trim() || 'Admin Reviewer',
      lastEditedAt: now,
    };
    setStatistics((prev) =>
      prev.map((row) => (row.id === editingRow.id ? updatedRow : row))
    );
    setEditingRow(null);
    if (auth.currentUser) {
      saveStatisticToFirestore(updatedRow)
        .then(() => showToast('Record updated in localStorage and synced to Cloud Firestore.'))
        .catch(() =>
          showToast('Saved locally; Firestore sync failed (check admin permissions or network).')
        );
    } else {
      showToast('Record updated locally with audit timestamp. Sign in above to sync to Firestore.');
    }
  };

  const handleResetToSeed = () => {
    setStatistics(INITIAL_CRIME_DATABASE_STATE.statistics);
    localStorage.removeItem(STORAGE_KEY);
    showToast('Database reset to verified SCRB Tamil Nadu 2023 official seed records.');
  };

  const handleExportCsv = () => {
    const headers = [
      'reporting_unit_id',
      'reporting_unit_name',
      'category_id',
      'category_name',
      'year',
      'registered_cases',
      'victims',
      'population_lakhs',
      'crime_rate',
      'classification',
      'report_name',
      'table_number',
      'verification_status',
      'original_source_ref',
      'audit_note',
      'notes',
    ];
    const lines = [
      headers.join(','),
      ...filteredStats.map((row) =>
        [
          row.reportingUnitId,
          unitMap.get(row.reportingUnitId)?.name ?? row.reportingUnitId,
          row.categoryId,
          categoryMap.get(row.categoryId)?.name ?? row.categoryId,
          row.year,
          row.registeredCases,
          row.victims,
          row.populationLakhs,
          row.crimeRate,
          row.classification,
          row.reportName,
          row.tableNumber,
          row.verificationStatus,
          row.originalSourceRef ?? `${row.reportName} — ${row.tableNumber}`,
          row.auditNote ?? '',
          row.notes ?? '',
        ]
          .map(csvEscape)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'safecity_tn_crime_statistics_export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    const headers = [
      'reporting_unit_id',
      'category_id',
      'year',
      'registered_cases',
      'victims',
      'population_lakhs',
      'crime_rate',
      'classification',
      'report_name',
      'table_number',
      'verification_status',
      'notes',
    ];
    const sampleRow = [
      'chennai',
      'total-ipc',
      '2023',
      '15698',
      '',
      '60.6',
      '259.0',
      'IPC',
      'Tamil Nadu Crime Review – 2023 Statistics',
      'Table 1.4',
      'Imported – Unverified CSV',
      'Leave blank or N/C if missing — do not invent values',
    ];
    const blob = new Blob([headers.join(',') + '\n' + sampleRow.map(csvEscape).join(',')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'safecity_crime_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCsvImportError(null);
    setParsedCsvRows([]);
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) {
          setCsvImportError('CSV file must include a header row and at least one data row.');
          return;
        }
        const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
        const required = ['reporting_unit_id', 'category_id', 'year', 'classification', 'report_name', 'table_number'];
        const missing = required.filter((col) => !headers.includes(col));
        if (missing.length > 0) {
          setCsvImportError(`Missing required column(s): ${missing.join(', ')}`);
          return;
        }

        const parsed: ParsedCsvRow[] = lines.slice(1).map((line, idx) => {
          const values = parseCsvLine(line);
          const raw: Record<string, string> = {};
          headers.forEach((h, i) => {
            raw[h] = values[i] ?? '';
          });

          const errors: string[] = [];
          const unitId = raw.reporting_unit_id.trim().toLowerCase();
          const catId = raw.category_id.trim().toLowerCase();
          if (!unitMap.has(unitId)) {
            errors.push(`Unknown reporting_unit_id "${raw.reporting_unit_id}"`);
          }
          if (!categoryMap.has(catId)) {
            errors.push(`Unknown category_id "${raw.category_id}"`);
          }
          const yearNum = Number(raw.year);
          if (![2021, 2022, 2023].includes(yearNum)) {
            errors.push(`Year must be 2021, 2022, or 2023 (got "${raw.year}")`);
          }
          const cls = raw.classification.trim().toUpperCase();
          if (!['IPC', 'SLL', 'IPC+SLL'].includes(cls)) {
            errors.push(`Invalid classification "${raw.classification}"`);
          }

          const cases = parseNullableNumber(raw.registered_cases);
          const victims = parseNullableNumber(raw.victims);
          const pop = parseNullableNumber(raw.population_lakhs);
          const rate = parseNullableNumber(raw.crime_rate);
          if (!cases.valid) errors.push('Invalid registered_cases number');
          if (!victims.valid) errors.push('Invalid victims number');
          if (!pop.valid) errors.push('Invalid population_lakhs number');
          if (!rate.valid) errors.push('Invalid crime_rate number');

          if (!raw.report_name.trim()) errors.push('report_name is required');
          if (!raw.table_number.trim()) errors.push('table_number is required');

          if (errors.length > 0) {
            return { rowNumber: idx + 2, record: null, errors, raw };
          }

          const validStatus: CrimeDatabaseVerificationStatus =
            raw.verification_status === 'Verified – Official Source' ||
            raw.verification_status === 'Verified – Manually Confirmed' ||
            raw.verification_status === 'Corrected – Pending Review' ||
            raw.verification_status === 'Imported – Unverified CSV'
              ? raw.verification_status
              : 'Imported – Unverified CSV';

          const record: AnnualCrimeStatistic = {
            id: `${unitId}-${catId}-${yearNum}`,
            reportingUnitId: unitId,
            categoryId: catId,
            year: yearNum as 2021 | 2022 | 2023,
            registeredCases: cases.value,
            victims: victims.value,
            populationLakhs: pop.value,
            crimeRate: rate.value,
            classification: cls as CrimeClassification,
            sourceId: 'csv-import',
            reportName: raw.report_name.trim(),
            tableNumber: raw.table_number.trim(),
            verificationStatus: validStatus,
            notes: raw.notes?.trim() || undefined,
            lastEditedAt: new Date().toISOString(),
            correctedBy: 'CSV Import',
          };

          return { rowNumber: idx + 2, record, errors: [], raw };
        });

        setParsedCsvRows(parsed);
      } catch {
        setCsvImportError('Failed to parse CSV file. Please verify file encoding and formatting.');
      }
    };
    reader.readAsText(file);
  };

  const validCsvRecords = parsedCsvRows.filter((r) => r.record !== null).map((r) => r.record!);
  const invalidCsvCount = parsedCsvRows.filter((r) => r.record === null).length;

  const handleConfirmCsvImport = () => {
    if (validCsvRecords.length === 0) return;
    setStatistics((prev) => {
      const byId = new Map(prev.map((r) => [r.id, r]));
      validCsvRecords.forEach((rec) => {
        byId.set(rec.id, rec);
      });
      return Array.from(byId.values());
    });
    setParsedCsvRows([]);
    setCsvFileName(null);
    setActiveTab('statistics');
    showToast(`Imported/updated ${validCsvRecords.length} record(s) from CSV into local database.`);
  };

  const tabs: { id: ActiveTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'audit', label: 'Validation Audit', icon: <ClipboardCheck className="w-4 h-4" />, count: CRIME_DATABASE_AUDIT_SUMMARY.totalChecked },
    { id: 'statistics', label: 'Annual Statistics', icon: <Database className="w-4 h-4" />, count: statistics.length },
    { id: 'units', label: 'Reporting Units', icon: <ShieldCheck className="w-4 h-4" />, count: units.length },
    { id: 'categories', label: 'Crime Categories', icon: <Filter className="w-4 h-4" />, count: categories.length },
    { id: 'sources', label: 'Sources & References', icon: <FileText className="w-4 h-4" />, count: sources.length },
    { id: 'import', label: 'CSV Import', icon: <Upload className="w-4 h-4" /> },
  ];

  const liveAuditCounts = useMemo(() => {
    return {
      verified: statistics.filter((r) => r.verificationStatus === 'Verified – Source Value Checked').length,
      incorrect: statistics.filter((r) => r.verificationStatus === 'Incorrect – Source Mismatch').length,
      pending: statistics.filter((r) => r.verificationStatus === 'Pending – Requires Manual Review').length,
      missing: statistics.filter((r) => r.verificationStatus === 'Missing – Not Reported').length,
    };
  }, [statistics]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-civic-blue">
            Official Reference Module · SCRB Tamil Nadu
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-civic-navy tracking-tight">
            Crime Intelligence Database
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            Structured annual crime statistics (2021–2023) sourced directly from Tamil Nadu Crime Review 2023 official PDFs. Preserves Chennai, Avadi, and Tambaram as separate official police reporting units.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Filtered CSV
          </button>
          <button
            type="button"
            onClick={handleResetToSeed}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Official Seed
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="rounded-md bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Cloud Firestore Sync & Migration Panel */}
      <FirestoreSyncPanel
        units={units}
        categories={categories}
        sources={sources}
        localStatistics={statistics}
        onLoadFromFirestore={(rows) => {
          setStatistics(rows);
          showToast(`Loaded ${rows.length} permanent records from Cloud Firestore.`);
        }}
      />

      {/* Critical Governance Banner */}
      <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row gap-3 items-start">
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-950 space-y-1">
          <p className="font-semibold">
            Data Governance Notice: Official District & Commissionerate-Level Aggregates Only
          </p>
          <p className="text-amber-900 leading-relaxed">
            These records are official annual aggregates and are <strong>not</strong> converted into street-level incident coordinates. Values marked <strong>N/C</strong> (Not Commenced — e.g., Avadi & Tambaram in 2021) and unreported victim/rate fields are stored strictly as <code>null</code> and never fabricated. No machine learning models have been trained on this dataset yet. Existing <code>localStorage</code> records remain intact alongside Cloud Firestore.
          </p>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">Reporting Units</p>
          <p className="text-2xl font-display font-bold text-civic-navy tabular-nums mt-1">{units.length}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">4 Districts · 3 Commissionerates</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">Crime Categories</p>
          <p className="text-2xl font-display font-bold text-civic-navy tabular-nums mt-1">{categories.length}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">IPC, SLL & Combined Heads</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">Annual Stat Rows</p>
          <p className="text-2xl font-display font-bold text-civic-navy tabular-nums mt-1">{statistics.length}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Years: 2021, 2022, 2023</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <p className="text-xs text-slate-500 font-medium">N/C Null Preserved</p>
          <p className="text-2xl font-display font-bold text-amber-700 tabular-nums mt-1">{ncNullCount}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Avadi & Tambaram 2021</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500 font-medium">TN State 2023 Ref</p>
          <p className="text-2xl font-display font-bold text-civic-navy tabular-nums mt-1">
            {TN_STATE_REFERENCE_2023.totalIpcSll.y2023.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            IPC+SLL · Rate {TN_STATE_REFERENCE_2023.totalIpcSll.rate2023}/L
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 flex overflow-x-auto gap-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'border-civic-blue text-civic-navy bg-white'
                  : 'border-transparent text-slate-600 hover:text-civic-navy hover:bg-slate-100/70'
              }`}
            >
              {tab.icon}
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-0.5 text-xs font-mono tabular-nums px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 0: Validation Audit Summary */}
      {activeTab === 'audit' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white rounded-lg border border-slate-200 p-4">
              <p className="text-[11px] text-slate-500 font-medium">Total Checked</p>
              <p className="text-2xl font-display font-bold text-civic-navy tabular-nums mt-1">
                {statistics.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">0 deleted / overwritten</p>
            </div>
            <div className="bg-emerald-50/70 rounded-lg border border-emerald-200 p-4">
              <p className="text-[11px] text-emerald-800 font-medium">Source Checked</p>
              <p className="text-2xl font-display font-bold text-emerald-900 tabular-nums mt-1">
                {liveAuditCounts.verified}
              </p>
              <button
                type="button"
                onClick={() => {
                  setVerificationFilter('Verified – Source Value Checked');
                  setActiveTab('statistics');
                }}
                className="text-[11px] text-emerald-700 underline mt-0.5 cursor-pointer"
              >
                Inspect records
              </button>
            </div>
            <div className="bg-red-50/70 rounded-lg border border-red-200 p-4">
              <p className="text-[11px] text-red-800 font-medium">Source Mismatch</p>
              <p className="text-2xl font-display font-bold text-red-900 tabular-nums mt-1">
                {liveAuditCounts.incorrect}
              </p>
              <button
                type="button"
                onClick={() => {
                  setVerificationFilter('Incorrect – Source Mismatch');
                  setActiveTab('statistics');
                }}
                className="text-[11px] text-red-700 underline mt-0.5 cursor-pointer"
              >
                Review mismatches
              </button>
            </div>
            <div className="bg-amber-50/70 rounded-lg border border-amber-200 p-4">
              <p className="text-[11px] text-amber-800 font-medium">Pending Review</p>
              <p className="text-2xl font-display font-bold text-amber-900 tabular-nums mt-1">
                {liveAuditCounts.pending}
              </p>
              <button
                type="button"
                onClick={() => {
                  setVerificationFilter('Pending – Requires Manual Review');
                  setActiveTab('statistics');
                }}
                className="text-[11px] text-amber-800 underline mt-0.5 cursor-pointer"
              >
                View pending
              </button>
            </div>
            <div className="bg-slate-100/80 rounded-lg border border-slate-300 p-4">
              <p className="text-[11px] text-slate-600 font-medium">Missing (N/C)</p>
              <p className="text-2xl font-display font-bold text-slate-800 tabular-nums mt-1">
                {liveAuditCounts.missing}
              </p>
              <button
                type="button"
                onClick={() => {
                  setVerificationFilter('Missing – Not Reported');
                  setActiveTab('statistics');
                }}
                className="text-[11px] text-slate-700 underline mt-0.5 cursor-pointer"
              >
                View N/C rows
              </button>
            </div>
            <div className="bg-white rounded-lg border border-slate-200 p-4">
              <p className="text-[11px] text-slate-500 font-medium">Duplicates / Errors</p>
              <p className="text-2xl font-display font-bold text-civic-navy tabular-nums mt-1">
                {CRIME_DATABASE_AUDIT_SUMMARY.duplicatesFound} / {CRIME_DATABASE_AUDIT_SUMMARY.reportingUnitMappingErrors}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">All 7 units distinct</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-civic-navy">
                  Source Discrepancies Found ({CRIME_DATABASE_AUDIT_SUMMARY.discrepancies.length})
                </h2>
                <span className="text-[11px] font-mono text-slate-500">
                  Audit {CRIME_DATABASE_AUDIT_SUMMARY.auditDate}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Original stored values were preserved during the audit. Review the cross-table differences below:
              </p>
              <div className="space-y-2.5">
                {CRIME_DATABASE_AUDIT_SUMMARY.discrepancies.map((d) => (
                  <div key={d.recordId} className="rounded-md border border-red-200 bg-red-50/40 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-red-950">
                        {d.unit} · Crime against Women (2023) — {d.field}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setUnitFilter(d.unit.toLowerCase());
                          setCategoryFilter('women-total');
                          setYearFilter('2023');
                          setVerificationFilter('all');
                          setActiveTab('statistics');
                        }}
                        className="text-[11px] font-medium text-red-800 underline cursor-pointer shrink-0"
                      >
                        Open row
                      </button>
                    </div>
                    <p className="font-mono text-[11px] text-red-900">
                      Stored: <strong>{d.storedValue}</strong> · Source: <strong>{d.sourceValue}</strong>
                    </p>
                    <p className="text-red-900/90 leading-relaxed">{d.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-civic-navy">
                Aggregate & State Total Checks
              </h2>
              <div className="divide-y divide-slate-100 text-xs">
                {CRIME_DATABASE_AUDIT_SUMMARY.aggregateChecks.map((chk) => (
                  <div key={chk.label} className="py-2.5 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-800">{chk.label}</p>
                      <p className="text-slate-600 mt-0.5">{chk.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-slate-50 rounded-lg border border-slate-200 p-5 space-y-2">
            <h3 className="text-xs font-semibold text-civic-navy uppercase tracking-wider">
              Audit Scope & Methodology Notes
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
              {CRIME_DATABASE_AUDIT_SUMMARY.scopeNotes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 1: Annual Statistics */}
      {activeTab === 'statistics' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white rounded-lg border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search unit, category, table, or note..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-civic-blue/30 focus:border-civic-blue"
              />
            </div>

            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="py-2 px-3 text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:border-civic-blue"
            >
              <option value="all">All 7 Reporting Units</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.type})
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="py-2 px-3 text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:border-civic-blue"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={classificationFilter}
              onChange={(e) => setClassificationFilter(e.target.value)}
              className="py-2 px-3 text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:border-civic-blue"
            >
              <option value="all">All Classes (IPC/SLL)</option>
              <option value="IPC">IPC</option>
              <option value="SLL">SLL</option>
              <option value="IPC+SLL">IPC+SLL</option>
            </select>

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="py-2 px-3 text-sm rounded-md border border-slate-300 bg-white focus:outline-none focus:border-civic-blue"
            >
              <option value="all">All Years (2021–2023)</option>
              <option value="2023">2023</option>
              <option value="2022">2022</option>
              <option value="2021">2021</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Showing <strong className="font-semibold text-civic-navy tabular-nums">{filteredStats.length}</strong> of{' '}
              <span className="tabular-nums">{statistics.length}</span> records
            </span>
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value)}
              className="py-1 px-2 text-xs rounded border border-slate-300 bg-white"
            >
              <option value="all">All Verification Statuses</option>
              <option value="Verified – Source Value Checked">Verified – Source Value Checked</option>
              <option value="Incorrect – Source Mismatch">Incorrect – Source Mismatch</option>
              <option value="Pending – Requires Manual Review">Pending – Requires Manual Review</option>
              <option value="Missing – Not Reported">Missing – Not Reported</option>
              <option value="Verified – Manually Confirmed">Verified – Manually Confirmed</option>
              <option value="Corrected – Pending Review">Corrected – Pending Review</option>
              <option value="Imported – Unverified CSV">Imported – Unverified CSV</option>
            </select>
          </div>

          {/* Data Table */}
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="px-3 py-3 text-left">Reporting Unit</th>
                    <th className="px-3 py-3 text-left">Category</th>
                    <th className="px-3 py-3 text-center">Year</th>
                    <th className="px-3 py-3 text-right">Cases</th>
                    <th className="px-3 py-3 text-right">Victims</th>
                    <th className="px-3 py-3 text-right">Pop (L)</th>
                    <th className="px-3 py-3 text-right">Rate / L</th>
                    <th className="px-3 py-3 text-center">Class</th>
                    <th className="px-3 py-3 text-left">Source / Table</th>
                    <th className="px-3 py-3 text-left">Status</th>
                    <th className="px-3 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStats.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                        No crime statistics match your current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredStats.map((row) => {
                      const unit = unitMap.get(row.reportingUnitId);
                      const cat = categoryMap.get(row.categoryId);
                      return (
                        <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="font-semibold text-civic-navy">{unit?.name ?? row.reportingUnitId}</div>
                            <div className="text-[11px] text-slate-500">{unit?.type}</div>
                          </td>
                          <td className="px-3 py-2.5 min-w-[220px]">
                            <div className="font-medium text-slate-800">{cat?.name ?? row.categoryId}</div>
                            {row.notes && (
                              <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2" title={row.notes}>
                                {row.notes}
                              </div>
                            )}
                            {row.auditNote && (
                              <div className="text-[10px] text-slate-600 mt-1 border-l-2 border-slate-300 pl-2" title={row.auditNote}>
                                {row.auditNote}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono tabular-nums font-medium text-slate-700">
                            {row.year}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                            {row.registeredCases === null ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px]">
                                N/C
                              </span>
                            ) : (
                              row.registeredCases.toLocaleString()
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {row.victims === null ? (
                              <span className="text-slate-400 italic">Not reported</span>
                            ) : (
                              row.victims.toLocaleString()
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {row.populationLakhs === null ? (
                              <span className="text-slate-400 italic">—</span>
                            ) : (
                              row.populationLakhs.toFixed(1)
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                            {row.crimeRate === null ? (
                              <span className="text-slate-400 italic">—</span>
                            ) : (
                              row.crimeRate.toFixed(1)
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              {row.classification}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="font-medium text-slate-700">{row.tableNumber}</div>
                            <div className="text-[11px] text-slate-500 max-w-[180px] truncate" title={row.reportName}>
                              {row.reportName}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded border text-[10px] font-medium ${statusBadgeClass(
                                row.verificationStatus
                              )}`}
                            >
                              {row.verificationStatus}
                            </span>
                            {row.lastEditedAt && (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                Edited by {row.correctedBy || 'Admin'}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => openEditModal(row)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:border-civic-blue hover:text-civic-blue cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Reporting Units */}
      {activeTab === 'units' && (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-xs text-blue-950">
            <strong>Non-Merging Policy:</strong> Official SCRB Tamil Nadu reports publish <strong>Chennai</strong>,{' '}
            <strong>Avadi</strong>, and <strong>Tambaram</strong> as separate Police Commissionerates alongside the districts of{' '}
            <strong>Chengalpattu</strong>, <strong>Thiruvallur</strong>, <strong>Kanchipuram</strong>, and <strong>Vellore</strong>. Their statistics are never merged without documented justification.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {units.map((u) => (
              <div key={u.id} className="bg-white rounded-lg border border-slate-200 p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-civic-navy">{u.name}</h2>
                    <p className="text-xs text-slate-500">
                      {u.type} · Compendium 2023 p. {u.compendiumPage}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      u.type === 'Commissionerate'
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {u.type}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{u.parentDistrictNote}</p>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <dt className="text-slate-500">2023 Population</dt>
                    <dd className="font-mono font-semibold text-civic-navy tabular-nums">
                      {u.populationLakhs2023} L
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Women Pop (T7.1)</dt>
                    <dd className="font-mono font-semibold text-civic-navy tabular-nums">
                      {u.womenPopulationLakhs2023} L
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Area (sq. km)</dt>
                    <dd className="font-mono font-semibold text-slate-800 tabular-nums">{u.areaSqKm}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Sub-Divisions</dt>
                    <dd className="font-mono font-semibold text-slate-800 tabular-nums">{u.subDivisions}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Police Stations</dt>
                    <dd className="font-mono font-semibold text-slate-800 tabular-nums">{u.policeStations}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">AWPS</dt>
                    <dd className="font-mono font-semibold text-slate-800 tabular-nums">{u.awps}</dd>
                  </div>
                </dl>

                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  {u.commencedYearNote}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Crime Categories */}
      {activeTab === 'categories' && (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-4 py-3 text-left">ID</th>
                  <th className="px-4 py-3 text-left">Crime Category</th>
                  <th className="px-4 py-3 text-left">Group</th>
                  <th className="px-4 py-3 text-center">Classification</th>
                  <th className="px-4 py-3 text-left">Section / Act</th>
                  <th className="px-4 py-3 text-left">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-slate-500">{c.id}</td>
                    <td className="px-4 py-3 font-semibold text-civic-navy">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600">{c.groupName}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {c.classification}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">{c.sectionOrAct}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-md">{c.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Sources & References */}
      {activeTab === 'sources' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {sources.map((src) => (
            <div key={src.id} className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span
                    className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${statusBadgeClass(
                      src.verificationStatus
                    )}`}
                  >
                    {src.verificationStatus}
                  </span>
                  <h2 className="font-display text-lg font-bold text-civic-navy pt-1">{src.reportName}</h2>
                  <p className="text-xs text-slate-600">
                    {src.organization} · {src.year} · {src.pageCount} pages
                  </p>
                </div>
                <a
                  href={src.filePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-civic-navy text-white hover:bg-civic-blue shrink-0"
                >
                  Open PDF
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{src.notes}</p>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-civic-navy uppercase tracking-wider">
                  Tables & Sections Extracted
                </h3>
                <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
                  {src.tablesCovered.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: CSV Import */}
      {activeTab === 'import' && (
        <div className="space-y-4">
          <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-civic-navy">
                  Import Crime Statistics CSV
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Upload a CSV matching the official schema to add or correct annual statistics. Blank or <code>N/C</code> cells are stored as <code>null</code> — missing values are never fabricated.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Download CSV Template
              </button>
            </div>

            <label className="block border-2 border-dashed border-slate-300 rounded-lg p-8 text-center hover:border-civic-blue transition-colors cursor-pointer bg-slate-50/50">
              <Upload className="w-7 h-7 text-slate-400 mx-auto mb-2" />
              <span className="block text-sm font-medium text-civic-navy">
                {csvFileName ? `Selected: ${csvFileName}` : 'Click to select a .csv file'}
              </span>
              <span className="block text-xs text-slate-500 mt-1">
                Required columns: reporting_unit_id, category_id, year, classification, report_name, table_number
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileChange}
                className="sr-only"
              />
            </label>

            {csvImportError && (
              <div className="rounded-md bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                {csvImportError}
              </div>
            )}

            {parsedCsvRows.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-700">
                    Parsed <strong className="tabular-nums">{parsedCsvRows.length}</strong> row(s):{' '}
                    <span className="text-emerald-700 font-semibold tabular-nums">{validCsvRecords.length} valid</span>
                    {invalidCsvCount > 0 && (
                      <>
                        {' · '}
                        <span className="text-red-700 font-semibold tabular-nums">{invalidCsvCount} with errors</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={validCsvRecords.length === 0}
                    onClick={handleConfirmCsvImport}
                    className="px-4 py-2 text-xs font-semibold rounded-md bg-civic-navy text-white hover:bg-civic-blue disabled:opacity-50 cursor-pointer"
                  >
                    Import {validCsvRecords.length} Valid Row(s)
                  </button>
                </div>

                <div className="border border-slate-200 rounded-md overflow-x-auto max-h-80">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-slate-600 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left">Line</th>
                        <th className="px-3 py-2 text-left">Unit</th>
                        <th className="px-3 py-2 text-left">Category</th>
                        <th className="px-3 py-2 text-center">Year</th>
                        <th className="px-3 py-2 text-right">Cases</th>
                        <th className="px-3 py-2 text-left">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedCsvRows.map((row) => (
                        <tr key={row.rowNumber} className={row.record ? 'bg-white' : 'bg-red-50/50'}>
                          <td className="px-3 py-2 font-mono text-slate-500">{row.rowNumber}</td>
                          <td className="px-3 py-2 font-mono">{row.raw.reporting_unit_id}</td>
                          <td className="px-3 py-2 font-mono">{row.raw.category_id}</td>
                          <td className="px-3 py-2 text-center font-mono">{row.raw.year}</td>
                          <td className="px-3 py-2 text-right font-mono">
                            {row.record?.registeredCases === null ? 'null (N/C)' : row.raw.registered_cases || 'null'}
                          </td>
                          <td className="px-3 py-2">
                            {row.record ? (
                              <span className="text-emerald-700 font-medium">Valid</span>
                            ) : (
                              <span className="text-red-700">{row.errors.join('; ')}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-200 max-w-lg w-full shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-civic-navy">
                  Correct / Review Statistic Record
                </h2>
                <p className="text-xs text-slate-500">
                  {unitMap.get(editingRow.reportingUnitId)?.name} · {categoryMap.get(editingRow.categoryId)?.name} ·{' '}
                  {editingRow.year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4 text-xs">
              {editError && (
                <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-800">{editError}</div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="font-medium text-slate-700">Registered Cases (blank = N/C)</span>
                  <input
                    type="text"
                    value={editCases}
                    onChange={(e) => setEditCases(e.target.value)}
                    placeholder="e.g. 15698 or N/C"
                    className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-medium text-slate-700">Victims (blank = not reported)</span>
                  <input
                    type="text"
                    value={editVictims}
                    onChange={(e) => setEditVictims(e.target.value)}
                    placeholder="Not reported"
                    className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-medium text-slate-700">Population (Lakhs)</span>
                  <input
                    type="text"
                    value={editPopulation}
                    onChange={(e) => setEditPopulation(e.target.value)}
                    placeholder="e.g. 60.6"
                    className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-medium text-slate-700">Crime Rate (per Lakh)</span>
                  <input
                    type="text"
                    value={editRate}
                    onChange={(e) => setEditRate(e.target.value)}
                    placeholder="e.g. 259.0"
                    className="w-full px-3 py-2 rounded border border-slate-300 font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="font-medium text-slate-700">Table Number</span>
                  <input
                    type="text"
                    value={editTable}
                    onChange={(e) => setEditTable(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-slate-300"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="font-medium text-slate-700">Verification Status</span>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as CrimeDatabaseVerificationStatus)}
                    className="w-full px-3 py-2 rounded border border-slate-300 bg-white"
                  >
                    <option value="Verified – Source Value Checked">Verified – Source Value Checked</option>
                    <option value="Pending – Requires Manual Review">Pending – Requires Manual Review</option>
                    <option value="Missing – Not Reported">Missing – Not Reported</option>
                    <option value="Incorrect – Source Mismatch">Incorrect – Source Mismatch</option>
                    <option value="Corrected – Pending Review">Corrected – Pending Review</option>
                    <option value="Verified – Manually Confirmed">Verified – Manually Confirmed</option>
                    <option value="Imported – Unverified CSV">Imported – Unverified CSV</option>
                  </select>
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="font-medium text-slate-700">Reviewer Name / ID</span>
                <input
                  type="text"
                  value={editAuthor}
                  onChange={(e) => setEditAuthor(e.target.value)}
                  placeholder="e.g. SCRB Data Reviewer"
                  className="w-full px-3 py-2 rounded border border-slate-300"
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-medium text-slate-700">Correction / Audit Note</span>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Document source page or reason for correction..."
                  className="w-full px-3 py-2 rounded border border-slate-300"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="px-4 py-2 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-civic-navy text-white hover:bg-civic-blue font-semibold cursor-pointer"
                >
                  Save Correction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

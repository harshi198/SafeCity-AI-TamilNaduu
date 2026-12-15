import React, { useEffect, useMemo, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { AlertTriangle, Database, Info, ShieldCheck } from 'lucide-react';
import './ChartsSetup';
import {
  CRIME_CATEGORIES,
  OFFICIAL_CRIME_STATISTICS,
  REPORTING_UNITS,
  TN_STATE_REFERENCE_2023,
} from '../data/crimeDatabaseSeed';
import { fetchStatisticsFromFirestore } from '../services/crimeFirestoreService';
import { AnnualCrimeStatistic } from '../types/crimeDatabase';

const UNIT_COLORS: Record<string, string> = {
  chennai: '#0B1F3A',
  chengalpattu: '#0F4C81',
  thiruvallur: '#2563EB',
  kanchipuram: '#0D9488',
  vellore: '#4F46E5',
  avadi: '#D97706',
  tambaram: '#B91C1C',
};

const MULTI_YEAR_CATEGORIES = [
  { id: 'total-ipc', label: 'Total IPC Crimes (T1.4)' },
  { id: 'total-sll', label: 'Total SLL Crimes (T1.5)' },
  { id: 'total-ipc-sll', label: 'Total IPC + SLL (T1.6)' },
  { id: 'women-total', label: 'Crime against Women (T7.1/T7.2)' },
  { id: 'children-total', label: 'Crime against Children (T8.1)' },
  { id: 'cyber-crimes', label: 'Cyber Crimes (T16.1)' },
];

const COMPARISON_CATEGORIES = [
  ...MULTI_YEAR_CATEGORIES,
  { id: 'violent-crimes', label: 'Violent Crimes Total (T3.1)' },
  { id: 'murder-302', label: 'Murder Sec. 302 (T1.7)' },
  { id: 'robbery', label: 'Robbery (T1.7)' },
  { id: 'theft-total', label: 'Theft Total (T1.7)' },
  { id: 'burglary-total', label: 'Burglary Total (T1.7)' },
];

const UNIT_BREAKDOWN_CATS = [
  'women-ipc-total',
  'women-sll-total',
  'rape-376',
  'assault-women-354',
  'pocso-girl-child',
  'murder-302',
  'robbery',
  'burglary-total',
  'theft-total',
  'violent-crimes',
];

export function OfficialCrimeAnalytics() {
  const [stats, setStats] = useState<AnnualCrimeStatistic[]>(OFFICIAL_CRIME_STATISTICS);
  const [dataSourceLabel, setDataSourceLabel] = useState<string>('Audited SCRB 2023 Seed');
  const [selectedCat, setSelectedCat] = useState<string>('total-ipc-sll');
  const [trendCat, setTrendCat] = useState<string>('total-ipc');
  const [selectedUnit, setSelectedUnit] = useState<string>('chennai');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const remote = await fetchStatisticsFromFirestore();
        if (active && remote.length > 0) {
          setStats(remote);
          setDataSourceLabel(`Cloud Firestore (${remote.length} rows)`);
        }
      } catch {
        // Fallback to audited official seed without failing the analysis page
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const catNameMap = useMemo(() => new Map(CRIME_CATEGORIES.map((c) => [c.id, c.name])), []);

  const unitComparison2023 = useMemo(() => {
    const rows = REPORTING_UNITS.map((u) => {
      const rec = stats.find(
        (s) => s.reportingUnitId === u.id && s.categoryId === selectedCat && s.year === 2023
      );
      return { unit: u, rec };
    });
    return {
      labels: rows.map((r) => `${r.unit.name}${r.unit.type === 'Commissionerate' ? ' (CP)' : ''}`),
      datasets: [
        {
          label: `${catNameMap.get(selectedCat) ?? selectedCat} — 2023 Cases`,
          data: rows.map((r) => r.rec?.registeredCases ?? null),
          backgroundColor: rows.map((r) => UNIT_COLORS[r.unit.id] ?? '#0F4C81'),
          borderRadius: 4,
        },
      ],
    };
  }, [stats, selectedCat, catNameMap]);

  const rateComparison2023 = useMemo(() => {
    const rows = REPORTING_UNITS.map((u) => {
      const rec = stats.find(
        (s) => s.reportingUnitId === u.id && s.categoryId === selectedCat && s.year === 2023
      );
      return { unit: u, rate: rec?.crimeRate ?? null };
    });
    const refRate =
      selectedCat === 'total-ipc'
        ? TN_STATE_REFERENCE_2023.totalIpc.rate2023
        : selectedCat === 'total-sll'
        ? TN_STATE_REFERENCE_2023.totalSll.rate2023
        : selectedCat === 'total-ipc-sll'
        ? TN_STATE_REFERENCE_2023.totalIpcSll.rate2023
        : selectedCat === 'women-total'
        ? TN_STATE_REFERENCE_2023.womenTotal2023.rate
        : null;

    return {
      refRate,
      chartData: {
        labels: rows.map((r) => r.unit.name),
        datasets: [
          {
            label: '2023 Crime Rate (per Lakh)',
            data: rows.map((r) => r.rate),
            backgroundColor: '#0F4C81',
            borderRadius: 4,
          },
        ],
      },
    };
  }, [stats, selectedCat]);

  const trendChartData = useMemo(() => {
    const years: (2021 | 2022 | 2023)[] = [2021, 2022, 2023];
    return {
      labels: ['2021', '2022', '2023'],
      datasets: REPORTING_UNITS.map((u) => ({
        label: u.name,
        data: years.map((yr) => {
          const rec = stats.find(
            (s) => s.reportingUnitId === u.id && s.categoryId === trendCat && s.year === yr
          );
          return rec?.registeredCases ?? null;
        }),
        borderColor: UNIT_COLORS[u.id] ?? '#0F4C81',
        backgroundColor: UNIT_COLORS[u.id] ?? '#0F4C81',
        tension: 0.2,
        spanGaps: false, // Never draw fake lines through N/C 2021 gaps
        pointRadius: 4,
      })),
    };
  }, [stats, trendCat]);

  const categoryBreakdownData = useMemo(() => {
    const items = UNIT_BREAKDOWN_CATS.map((catId) => {
      const rec = stats.find(
        (s) => s.reportingUnitId === selectedUnit && s.categoryId === catId && s.year === 2023
      );
      return {
        label: catNameMap.get(catId) ?? catId,
        value: rec?.registeredCases ?? 0,
      };
    });
    return {
      labels: items.map((i) => i.label),
      datasets: [
        {
          label: `${REPORTING_UNITS.find((u) => u.id === selectedUnit)?.name ?? selectedUnit} — 2023 Cases`,
          data: items.map((i) => i.value),
          backgroundColor: '#0B1F3A',
          borderRadius: 4,
        },
      ],
    };
  }, [stats, selectedUnit, catNameMap]);

  const selectedCatStatus = useMemo(() => {
    const rows = stats.filter((s) => s.categoryId === selectedCat && s.year === 2023);
    const verified = rows.filter((r) => r.verificationStatus === 'Verified – Source Value Checked').length;
    const mismatch = rows.filter((r) => r.verificationStatus === 'Incorrect – Source Mismatch').length;
    const pending = rows.filter((r) => r.verificationStatus === 'Pending – Requires Manual Review').length;
    return { total: rows.length, verified, mismatch, pending };
  }, [stats, selectedCat]);

  const totalPending = useMemo(
    () => stats.filter((r) => r.verificationStatus === 'Pending – Requires Manual Review').length,
    [stats]
  );
  const totalMissing = useMemo(
    () => stats.filter((r) => r.verificationStatus === 'Missing – Not Reported').length,
    [stats]
  );

  return (
    <section className="space-y-6">
      {/* Honest ML Data Readiness Audit */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-950">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
            <h2 className="font-display text-lg font-bold">
              AI / ML Readiness Audit — Models Not Trained Yet
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded bg-white border border-amber-200 text-amber-900">
            <Database className="w-3 h-3" />
            Source: {dataSourceLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-white rounded border border-amber-200 p-3 space-y-1">
            <p className="font-semibold text-civic-navy">Random Forest Risk Classifier</p>
            <p className="font-mono text-amber-800 font-semibold">Status: NOT TRAINED</p>
            <p className="text-slate-600 leading-relaxed">
              Current dataset contains only {stats.length} annual district/commissionerate aggregate rows ({REPORTING_UNITS.length} units × 3 years, {totalPending} pending manual PDF check, {totalMissing} N/C null). Insufficient sample size and features for valid training or testing.
            </p>
          </div>
          <div className="bg-white rounded border border-amber-200 p-3 space-y-1">
            <p className="font-semibold text-civic-navy">DBSCAN Hotspot Clustering</p>
            <p className="font-mono text-red-800 font-semibold">Status: UNAVAILABLE</p>
            <p className="text-slate-600 leading-relaxed">
              Requires genuine individual crime incident latitude/longitude coordinates. Official SCRB 2023 PDFs contain zero street-level coordinates; annual totals are never converted to artificial coordinates.
            </p>
          </div>
          <div className="bg-white rounded border border-amber-200 p-3 space-y-1">
            <p className="font-semibold text-civic-navy">Model Evaluation Metrics</p>
            <p className="font-mono text-slate-600 font-semibold">Accuracy / F1: N/A</p>
            <p className="text-slate-600 leading-relaxed">
              No evaluation metrics are displayed because no model has been trained or evaluated yet. Metrics will appear only after genuine train/test validation on suitable data.
            </p>
          </div>
        </div>

        <div className="text-xs text-amber-950 flex items-start gap-2 pt-1">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p>
            <strong>Additional data required for ML:</strong> (1) Anonymized, genuine incident-level records with exact timestamps &amp; GPS coordinates (for DBSCAN), (2) environmental/temporal features (lighting audits, verified CCTV status, patrol frequency, land use) and independent risk labels (for Random Forest), and (3) multi-year sub-district station-level history beyond 3 annual points.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-civic-blue inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Official SCRB Tamil Nadu 2023 Statistics (Separate Units Preserved)
          </p>
          <h2 className="font-display text-2xl font-bold text-civic-navy mt-1">
            District &amp; Commissionerate Official Analysis
          </h2>
        </div>
        <div className="text-xs text-slate-600 flex flex-wrap gap-2">
          <span className="px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-800">
            {selectedCatStatus.verified}/{selectedCatStatus.total} Checked
          </span>
          {selectedCatStatus.mismatch > 0 && (
            <span className="px-2 py-1 rounded border border-red-200 bg-red-50 text-red-800">
              {selectedCatStatus.mismatch} Rate Mismatch (T7.1 vs T7.2)
            </span>
          )}
          {selectedCatStatus.pending > 0 && (
            <span className="px-2 py-1 rounded border border-amber-200 bg-amber-50 text-amber-800">
              {selectedCatStatus.pending} Pending Manual Review
            </span>
          )}
        </div>
      </div>

      {/* Charts Row 1: 2023 Unit Comparison + Rate per Lakh */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-civic-navy">
                Reporting Unit Comparison (2023 Cases)
              </h3>
              <p className="text-xs text-slate-500">
                CP = separate Police Commissionerate (Chennai, Avadi, Tambaram never merged)
              </p>
            </div>
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white font-medium text-civic-navy"
            >
              {COMPARISON_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="h-[280px]">
            <Bar
              data={unitComparison2023}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-civic-navy">
              Crime Rate per Lakh (2023)
            </h3>
            <p className="text-xs text-slate-500">
              {rateComparison2023.refRate !== null
                ? `Official TN State Reference Rate: ${rateComparison2023.refRate} per lakh`
                : 'TN state reference rate not extracted for this sub-category'}
            </p>
          </div>
          <div className="h-[280px]">
            <Bar
              data={rateComparison2023.chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Charts Row 2: Year-wise Trend (2021–2023) + Category-wise Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-civic-navy">
                Year-wise Trend (2021–2023)
              </h3>
              <p className="text-xs text-slate-500">
                Gaps indicate N/C (Not Commenced) for Avadi &amp; Tambaram in 2021
              </p>
            </div>
            <select
              value={trendCat}
              onChange={(e) => setTrendCat(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white font-medium text-civic-navy"
            >
              {MULTI_YEAR_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="h-[280px]">
            <Line
              data={trendChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true } },
                plugins: {
                  legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
                },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-civic-navy">
                Category-wise Breakdown (2023)
              </h3>
              <p className="text-xs text-slate-500">
                Verified Table 7.2, Table 3.1, and Table 1.7 IPC/SLL heads
              </p>
            </div>
            <select
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white font-medium text-civic-navy"
            >
              {REPORTING_UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.type})
                </option>
              ))}
            </select>
          </div>
          <div className="h-[280px]">
            <Bar
              data={categoryBreakdownData}
              options={{
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { x: { beginAtZero: true } },
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

import React, { useMemo, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import '../components/ChartsSetup';
import { useApp } from '../context/AppContext';
import { DISTRICT_DATA, SUPPORTED_DISTRICTS } from '../data/districts';
import { CRIME_CATEGORIES } from '../data/sampleData';
import { InteractiveMap } from '../components/InteractiveMap';
import { OfficialCrimeAnalytics } from '../components/OfficialCrimeAnalytics';
import { SupportedDistrict } from '../types/safecity';

const TIME_WINDOWS = [
  'Morning (06–12)',
  'Afternoon (12–17)',
  'Evening (17–21)',
  'Night (21–06)',
] as const;

export function CrimeAnalysisPage() {
  const { selectedDistrict, setSelectedDistrict, crimeRecords, infrastructure } = useApp();
  const [scope, setScope] = useState<'ALL' | SupportedDistrict>('ALL');

  const records = useMemo(
    () => (scope === 'ALL' ? crimeRecords : crimeRecords.filter((r) => r.district === scope)),
    [crimeRecords, scope]
  );

  const timeData = {
    labels: [...TIME_WINDOWS],
    datasets: [
      {
        label: 'Incidents (Sample)',
        data: TIME_WINDOWS.map((tw) => records.filter((r) => r.timeWindow === tw).length),
        backgroundColor: '#0F4C81',
        borderRadius: 4,
      },
    ],
  };

  const riskData = {
    labels: ['Low Risk', 'Medium Risk', 'High Risk'],
    datasets: [
      {
        data: [
          records.filter((r) => r.riskLevel === 'Low').length,
          records.filter((r) => r.riskLevel === 'Medium').length,
          records.filter((r) => r.riskLevel === 'High').length,
        ],
        backgroundColor: ['#15803D', '#B45309', '#B91C1C'],
      },
    ],
  };

  const categoryData = {
    labels: CRIME_CATEGORIES,
    datasets: [
      {
        label: 'Sample Count',
        data: CRIME_CATEGORIES.map((c) => records.filter((r) => r.category === c).length),
        backgroundColor: '#0B1F3A',
        borderRadius: 4,
      },
    ],
  };

  const center =
    scope === 'ALL' ? DISTRICT_DATA[selectedDistrict].center : DISTRICT_DATA[scope].center;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Analytical Overview · Future ML Integration Ready
          </p>
          <h1 className="font-display text-3xl font-bold text-civic-navy mt-1">
            Crime Pattern Analysis Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <label htmlFor="analysis-scope" className="text-sm font-medium text-slate-700">
            Scope
          </label>
          <select
            id="analysis-scope"
            value={scope}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'ALL') setScope('ALL');
              else {
                setScope(v as SupportedDistrict);
                setSelectedDistrict(v as SupportedDistrict);
              }
            }}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-medium text-civic-navy"
          >
            <option value="ALL">All 5 Pilot Districts</option>
            {SUPPORTED_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Official SCRB Tamil Nadu 2023 Analytics + Honest ML Readiness Audit */}
      <OfficialCrimeAnalytics />

      {/* Existing Sample Demonstration Charts (Preserved Intact) */}
      <div className="pt-4 border-t border-slate-200 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
          DEMO DATA — Sample Incident-Level Prototype Views (Not Official SCRB Coordinates)
        </p>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-civic-navy">
            Time-of-Day Pattern (Sample)
          </h2>
          <div className="h-[250px]">
            <Bar
              data={timeData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-civic-navy">
            Risk Tier Share
          </h2>
          <div className="h-[250px]">
            <Doughnut
              data={riskData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-civic-navy">
            Category Breakdown
          </h2>
          <div className="h-[250px]">
            <Bar
              data={categoryData}
              options={{
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Spatial Hotspot View */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-civic-navy">
            Spatial Hotspot Distribution ({scope === 'ALL' ? '5 Pilot Districts' : scope})
          </h2>
          <span className="text-xs text-slate-500">
            Demonstration points · DBSCAN clustering API pending backend integration
          </span>
        </div>
        <InteractiveMap
          center={center}
          zoom={scope === 'ALL' ? 10 : 12}
          crimeRecords={records}
          infrastructure={infrastructure.filter((i) => scope === 'ALL' || i.district === scope)}
          heightClass="h-[420px]"
        />
      </div>

      {/* ML Readiness Architecture Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
          <p className="text-xs font-medium text-slate-500">Future Python ML Model 01 · Not Yet Trained</p>
          <h3 className="font-display text-xl font-bold text-civic-navy">
            Random Forest Risk Classification
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Planned backend pipeline will classify areas into Low, Medium, and High risk tiers using historical incident density, time-of-day windows, and infrastructure features once verified datasets are connected.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
          <p className="text-xs font-medium text-slate-500">Future Python ML Model 02 · Not Yet Trained</p>
          <h3 className="font-display text-xl font-bold text-civic-navy">
            DBSCAN Spatial Hotspot Clustering
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Planned density-based clustering service will identify recurring spatial incident clusters across Chennai, Chengalpattu, Tiruvallur, Kanchipuram, and Vellore without requiring arbitrary grid boundaries.
          </p>
        </div>
      </section>
    </div>
  );
}

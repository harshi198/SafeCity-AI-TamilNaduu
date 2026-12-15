import React, { useMemo, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { Plus, RotateCcw } from 'lucide-react';
import '../components/ChartsSetup';
import { useApp } from '../context/AppContext';
import { DISTRICT_DATA, SUPPORTED_DISTRICTS } from '../data/districts';
import { CRIME_CATEGORIES } from '../data/sampleData';
import { InteractiveMap } from '../components/InteractiveMap';
import {
  CrimeCategory,
  ReportStatus,
  RiskLevel,
  SupportedDistrict,
} from '../types/safecity';

const REPORT_STATUSES: ReportStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned to Station',
  'Resolved',
  'Rejected',
];

export function PoliceDashboard() {
  const {
    user,
    selectedDistrict,
    setSelectedDistrict,
    crimeRecords,
    citizenReports,
    infrastructure,
    updateReportStatus,
    addCrimeRecord,
    addCctvRecord,
    resetDemoData,
  } = useApp();

  const [districtFilter, setDistrictFilter] = useState<'ALL' | SupportedDistrict>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | CrimeCategory>('ALL');
  const [areaSearch, setAreaSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('2026-10-01');
  const [activeTab, setActiveTab] = useState<'overview' | 'records' | 'reports' | 'cctv'>('overview');

  // Forms state
  const [showAddCrime, setShowAddCrime] = useState(false);
  const [newCrimeArea, setNewCrimeArea] = useState('');
  const [newCrimeCat, setNewCrimeCat] = useState<CrimeCategory>('Harassment & Stalking');
  const [newCrimeRisk, setNewCrimeRisk] = useState<RiskLevel>('Medium');
  const [newCrimeDesc, setNewCrimeDesc] = useState('');

  const [showAddCctv, setShowAddCctv] = useState(false);
  const [newCctvName, setNewCctvName] = useState('');
  const [newCctvArea, setNewCctvArea] = useState('');
  const [newCctvDetails, setNewCctvDetails] = useState('');

  const filteredCrimes = useMemo(() => {
    return crimeRecords.filter((rec) => {
      if (districtFilter !== 'ALL' && rec.district !== districtFilter) return false;
      if (categoryFilter !== 'ALL' && rec.category !== categoryFilter) return false;
      if (areaSearch.trim() && !rec.area.toLowerCase().includes(areaSearch.toLowerCase())) {
        return false;
      }
      if (dateFrom && rec.date < dateFrom) return false;
      return true;
    });
  }, [crimeRecords, districtFilter, categoryFilter, areaSearch, dateFrom]);

  const filteredReports = useMemo(() => {
    return districtFilter === 'ALL'
      ? citizenReports
      : citizenReports.filter((r) => r.district === districtFilter);
  }, [citizenReports, districtFilter]);

  const cctvRecords = useMemo(() => {
    return infrastructure.filter(
      (i) => i.type === 'cctv' && (districtFilter === 'ALL' || i.district === districtFilter)
    );
  }, [infrastructure, districtFilter]);

  const pendingReportsCount = citizenReports.filter(
    (r) => r.status === 'Submitted' || r.status === 'Under Review'
  ).length;

  const highRiskCount = filteredCrimes.filter((c) => c.riskLevel === 'High').length;

  const mapCenter =
    districtFilter === 'ALL'
      ? DISTRICT_DATA[selectedDistrict].center
      : DISTRICT_DATA[districtFilter].center;

  // Chart data
  const districtChartData = {
    labels: SUPPORTED_DISTRICTS,
    datasets: [
      {
        label: 'Sample Incident Records',
        data: SUPPORTED_DISTRICTS.map(
          (d) => crimeRecords.filter((c) => c.district === d).length
        ),
        backgroundColor: '#0F4C81',
        borderRadius: 4,
      },
    ],
  };

  const categoryChartData = {
    labels: CRIME_CATEGORIES,
    datasets: [
      {
        label: 'Records',
        data: CRIME_CATEGORIES.map(
          (cat) => filteredCrimes.filter((c) => c.category === cat).length
        ),
        backgroundColor: '#0B1F3A',
        borderRadius: 4,
      },
    ],
  };

  const trendChartData = {
    labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    datasets: [
      {
        label: 'Monthly Trend (Sample)',
        data: [
          Math.max(2, Math.round(filteredCrimes.length * 0.65)),
          Math.max(3, Math.round(filteredCrimes.length * 0.8)),
          Math.max(2, Math.round(filteredCrimes.length * 0.72)),
          filteredCrimes.filter((c) => c.date.startsWith('2026-10')).length + 2,
          filteredCrimes.filter((c) => c.date.startsWith('2026-11')).length + 3,
          filteredCrimes.filter((c) => c.date.startsWith('2026-12')).length + 1,
        ],
        borderColor: '#0F4C81',
        backgroundColor: 'rgba(15, 76, 129, 0.12)',
        fill: true,
        tension: 0.35,
      },
    ],
  };

  const handleDistrictChange = (val: string) => {
    if (val === 'ALL') {
      setDistrictFilter('ALL');
    } else {
      const d = val as SupportedDistrict;
      setDistrictFilter(d);
      setSelectedDistrict(d);
    }
  };

  const handleCreateCrime = (e: React.FormEvent) => {
    e.preventDefault();
    const dist = districtFilter === 'ALL' ? selectedDistrict : districtFilter;
    const base = DISTRICT_DATA[dist].center;
    addCrimeRecord({
      district: dist,
      area: newCrimeArea.trim() || DISTRICT_DATA[dist].pilotZones[0],
      category: newCrimeCat,
      date: new Date().toISOString().slice(0, 10),
      timeWindow: 'Evening (17–21)',
      location: {
        lat: base.lat + (Math.random() - 0.5) * 0.03,
        lng: base.lng + (Math.random() - 0.5) * 0.03,
      },
      riskLevel: newCrimeRisk,
      status: 'Verified (Sample)',
      description: newCrimeDesc.trim() || 'Sample entry logged via Police Console.',
    });
    setNewCrimeArea('');
    setNewCrimeDesc('');
    setShowAddCrime(false);
  };

  const handleCreateCctv = (e: React.FormEvent) => {
    e.preventDefault();
    const dist = districtFilter === 'ALL' ? selectedDistrict : districtFilter;
    const base = DISTRICT_DATA[dist].center;
    addCctvRecord({
      district: dist,
      name: newCctvName.trim() || `${dist} Corridor CCTV (Demo)`,
      area: newCctvArea.trim() || DISTRICT_DATA[dist].pilotZones[0],
      location: {
        lat: base.lat + (Math.random() - 0.5) * 0.025,
        lng: base.lng + (Math.random() - 0.5) * 0.025,
      },
      verified: true,
      details: newCctvDetails.trim() || 'Wide-angle junction node (Sample record)',
    });
    setNewCctvName('');
    setNewCctvArea('');
    setNewCctvDetails('');
    setShowAddCctv(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Police Authority Console · {user?.stationName || 'Demo Operations View'}
          </p>
          <h1 className="font-display text-3xl font-bold text-civic-navy mt-1">
            Crime Intelligence Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('records');
              setShowAddCrime(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md bg-civic-navy text-white hover:bg-civic-blue cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Crime Record
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1">
          <label htmlFor="pol-district" className="text-xs font-medium text-slate-600">
            District (5 Pilot Districts)
          </label>
          <select
            id="pol-district"
            value={districtFilter}
            onChange={(e) => handleDistrictChange(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">All 5 Pilot Districts</option>
            {SUPPORTED_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="pol-category" className="text-xs font-medium text-slate-600">
            Crime Category
          </label>
          <select
            id="pol-category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | CrimeCategory)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">All Categories</option>
            {CRIME_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="pol-area" className="text-xs font-medium text-slate-600">
            Area / Locality
          </label>
          <input
            id="pol-area"
            type="text"
            value={areaSearch}
            onChange={(e) => setAreaSearch(e.target.value)}
            placeholder="Search area (e.g., Guindy)"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pol-date" className="text-xs font-medium text-slate-600">
            From Date
          </label>
          <input
            id="pol-date"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
          />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Total Filtered Records</p>
          <p className="font-mono text-3xl font-bold text-civic-navy tabular-nums mt-1">
            {filteredCrimes.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">SAMPLE DATA</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">High-Risk Classified</p>
          <p className="font-mono text-3xl font-bold text-risk-high tabular-nums mt-1">
            {highRiskCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Rule label · ML planned</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Pending Citizen Reports</p>
          <p className="font-mono text-3xl font-bold text-risk-medium tabular-nums mt-1">
            {pendingReportsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Awaiting review action</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Verified CCTV Nodes</p>
          <p className="font-mono text-3xl font-bold text-civic-blue tabular-nums mt-1">
            {cctvRecords.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Demonstration markers</p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {[
          { id: 'overview', label: 'Analytics & Map' },
          { id: 'records', label: `Crime Records (${filteredCrimes.length})` },
          { id: 'reports', label: `Citizen Reports (${filteredReports.length})` },
          { id: 'cctv', label: `CCTV Records (${cctvRecords.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-civic-navy shadow-sm'
                : 'text-slate-600 hover:text-civic-navy'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-civic-navy">
                  Hotspot & Infrastructure Map
                </h2>
                <span className="text-xs text-slate-500">DBSCAN clustering planned for backend</span>
              </div>
              <InteractiveMap
                center={mapCenter}
                zoom={districtFilter === 'ALL' ? 10 : 12}
                crimeRecords={filteredCrimes}
                infrastructure={infrastructure.filter(
                  (i) => districtFilter === 'ALL' || i.district === districtFilter
                )}
                heightClass="h-[380px]"
              />
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-civic-navy">
                  District-wise Statistics
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Comparison across the 5 supported pilot districts (Sample Data)
                </p>
              </div>
              <div className="h-[260px]">
                <Bar
                  data={districtChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true, ticks: { stepSize: 2 } } },
                  }}
                />
              </div>
              <p className="text-xs text-slate-500 border-t border-slate-200 pt-3">
                Risk classification tiers (Low / Medium / High) currently use sample tags. Future Python API will run Random Forest classification.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-civic-navy">
                Category Distribution
              </h2>
              <div className="h-[260px]">
                <Bar
                  data={categoryChartData}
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

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-civic-navy">
                Crime Trend Over Time (Sample Series)
              </h2>
              <div className="h-[260px]">
                <Line
                  data={trendChartData}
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
        </div>
      )}

      {activeTab === 'records' && (
        <div className="space-y-6">
          {showAddCrime && (
            <form
              onSubmit={handleCreateCrime}
              className="bg-white border border-slate-300 rounded-lg p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-civic-navy">
                  Add Demonstration Crime Record
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddCrime(false)}
                  className="text-sm text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={newCrimeArea}
                  onChange={(e) => setNewCrimeArea(e.target.value)}
                  placeholder="Area / Locality name"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <select
                  value={newCrimeCat}
                  onChange={(e) => setNewCrimeCat(e.target.value as CrimeCategory)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {CRIME_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={newCrimeRisk}
                  onChange={(e) => setNewCrimeRisk(e.target.value as RiskLevel)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="Low">Low Risk</option>
                  <option value="Medium">Medium Risk</option>
                  <option value="High">High Risk</option>
                </select>
              </div>
              <input
                type="text"
                value={newCrimeDesc}
                onChange={(e) => setNewCrimeDesc(e.target.value)}
                placeholder="Brief demonstration summary..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium bg-civic-navy text-white rounded-md hover:bg-civic-blue cursor-pointer"
              >
                Save Sample Record
              </button>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">District · Area</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Risk Tier</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredCrimes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No sample records match your current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredCrimes.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {rec.id}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-900">{rec.district}</span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span className="text-slate-600">{rec.area}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{rec.category}</td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                          {rec.date}
                        </td>
                        <td
                          className={`py-3 px-4 font-semibold whitespace-nowrap ${
                            rec.riskLevel === 'High'
                              ? 'text-risk-high'
                              : rec.riskLevel === 'Medium'
                              ? 'text-risk-medium'
                              : 'text-risk-low'
                          }`}
                        >
                          {rec.riskLevel}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {rec.status}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {filteredReports.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              No citizen reports found for the selected district.
            </div>
          ) : (
            filteredReports.map((rpt) => (
              <div key={rpt.id} className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-civic-navy">{rpt.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rpt.district} / {rpt.area}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rpt.incidentDate} {rpt.incidentTime}</span>
                  </div>
                  <h3 className="font-semibold text-slate-900">{rpt.category}</h3>
                  <p className="text-sm text-slate-600">{rpt.description}</p>
                  <p className="text-xs text-slate-500">
                    Location: {rpt.locationText} · Reporter: {rpt.reporterName}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0 min-w-[200px]">
                  <label htmlFor={`status-${rpt.id}`} className="text-xs text-slate-500">
                    Review Status
                  </label>
                  <select
                    id={`status-${rpt.id}`}
                    value={rpt.status}
                    onChange={(e) =>
                      updateReportStatus(
                        rpt.id,
                        e.target.value as ReportStatus,
                        `${rpt.district} Control Desk`,
                        `Updated by ${user?.name || 'Police Authority'} on ${new Date().toISOString().slice(0, 10)}.`
                      )
                    }
                    className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-medium text-civic-navy"
                  >
                    {REPORT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'cctv' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAddCctv((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md bg-civic-navy text-white hover:bg-civic-blue cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Verified CCTV Node
            </button>
          </div>

          {showAddCctv && (
            <form
              onSubmit={handleCreateCctv}
              className="bg-white border border-slate-300 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                type="text"
                required
                value={newCctvName}
                onChange={(e) => setNewCctvName(e.target.value)}
                placeholder="Camera location name"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                required
                value={newCctvArea}
                onChange={(e) => setNewCctvArea(e.target.value)}
                placeholder="Area / Junction"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={newCctvDetails}
                onChange={(e) => setNewCctvDetails(e.target.value)}
                placeholder="Coverage note"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium bg-civic-blue text-white rounded-md hover:bg-civic-navy cursor-pointer"
              >
                Save CCTV Node
              </button>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Location Name</th>
                  <th className="py-3 px-4">District · Area</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {cctvRecords.map((cam) => (
                  <tr key={cam.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{cam.id}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{cam.name}</td>
                    <td className="py-3 px-4 text-slate-600">
                      {cam.district} · {cam.area}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{cam.details}</td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500">
                      {cam.lastUpdated}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

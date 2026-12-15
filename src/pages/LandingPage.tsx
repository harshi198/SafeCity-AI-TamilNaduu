import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, Shield, BarChart3, Navigation, FileText } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DISTRICT_DATA, DISTRICT_LIST, SUPPORTED_DISTRICTS } from '../data/districts';
import { TamilNaduMap } from '../components/TamilNaduMap';
import { SupportedDistrict } from '../types/safecity';

export function LandingPage() {
  const { selectedDistrict, setSelectedDistrict, crimeRecords, infrastructure } = useApp();
  const navigate = useNavigate();
  const activeDistrict = DISTRICT_DATA[selectedDistrict];

  const districtCrimes = crimeRecords.filter((c) => c.district === selectedDistrict);
  const districtCctv = infrastructure.filter(
    (i) => i.district === selectedDistrict && i.type === 'cctv'
  );
  const districtPolice = infrastructure.filter(
    (i) => i.district === selectedDistrict && i.type === 'police_station'
  );

  return (
    <div>
      {/* Hero Banner */}
      <section className="relative bg-civic-navy text-white overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/tn_civic_skyline_1797308923503.jpg"
            alt="Chennai Tamil Nadu urban boulevard with streetlights at dusk"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F3A]/95 via-[#0B1F3A]/80 to-[#0B1F3A]/55" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-3xl space-y-6">
            <p className="text-xs sm:text-sm font-medium tracking-wide text-amber-300">
              Tamil Nadu Public Safety Initiative · Pilot Phase (5 Districts)
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-tight text-white">
              SafeCity AI – Tamil Nadu
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
              Crime pattern analysis, district intelligence, citizen incident reporting, and explainable women safety route navigation for Chennai, Chengalpattu, Tiruvallur, Kanchipuram, and Vellore.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/navigation"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-white text-civic-navy font-semibold text-sm hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <Navigation className="w-4 h-4" />
                Open Safety Navigation
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-md border border-white/35 bg-white/10 text-white font-medium text-sm hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                Police & Citizen Portal
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <p className="text-xs text-slate-300 pt-2">
              Demonstration dataset active · Pilot data covers only 5 districts · Not a substitute for emergency services (100 / 112 / 181).
            </p>
          </div>
        </div>
      </section>

      {/* Supported Pilot Strip */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="pt-2 lg:pt-0">
            <p className="text-xs text-slate-500">Pilot Districts Covered</p>
            <p className="font-display text-2xl font-bold text-civic-navy tabular-nums mt-1">5 of 38</p>
            <p className="text-xs text-slate-500 mt-0.5">Northern TN corridor only</p>
          </div>
          <div className="pt-2 lg:pt-0 lg:pl-6">
            <p className="text-xs text-slate-500">Sample Incident Records</p>
            <p className="font-display text-2xl font-bold text-civic-navy tabular-nums mt-1">
              {crimeRecords.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Clearly labeled demo data</p>
          </div>
          <div className="pt-2 lg:pt-0 lg:pl-6">
            <p className="text-xs text-slate-500">Mapped Infrastructure Nodes</p>
            <p className="font-display text-2xl font-bold text-civic-navy tabular-nums mt-1">
              {infrastructure.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Police, CCTV, hospitals, lights</p>
          </div>
          <div className="pt-2 lg:pt-0 lg:pl-6">
            <p className="text-xs text-slate-500">Route Scoring Method</p>
            <p className="font-display text-2xl font-bold text-civic-navy mt-1">Weighted</p>
            <p className="text-xs text-slate-500 mt-0.5">Transparent rule-based index</p>
          </div>
        </div>
      </section>

      {/* Interactive Tamil Nadu Map Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-civic-navy">
              Tamil Nadu Pilot Coverage Map
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2">
              Detailed demonstration data and safety route modeling are currently restricted to five districts. Remaining districts across Tamil Nadu are planned for future expansion.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label htmlFor="landing-district-select" className="text-sm font-medium text-slate-700 whitespace-nowrap">
              Select District
            </label>
            <select
              id="landing-district-select"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value as SupportedDistrict)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-2 focus:outline-civic-blue"
            >
              {SUPPORTED_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7">
            <TamilNaduMap
              selectedDistrict={selectedDistrict}
              onSelectDistrict={setSelectedDistrict}
              heightClass="h-[420px]"
            />
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Selected Pilot District · {activeDistrict.tamilName}
                </p>
                <h3 className="font-display text-2xl font-bold text-civic-navy mt-1">
                  {activeDistrict.name}
                </h3>
                <p className="text-sm text-slate-600 mt-1">{activeDistrict.sampleCoverageNote}</p>
              </div>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Sample Logs</p>
                  <p className="font-mono text-xl font-semibold text-civic-navy tabular-nums mt-0.5">
                    {districtCrimes.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">CCTV Nodes</p>
                  <p className="font-mono text-xl font-semibold text-civic-navy tabular-nums mt-0.5">
                    {districtCctv.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Police Desks</p>
                  <p className="font-mono text-xl font-semibold text-civic-navy tabular-nums mt-0.5">
                    {districtPolice.length}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <p className="font-medium text-slate-900">Key Pilot Zones</p>
                <p className="text-slate-600 leading-relaxed">
                  {activeDistrict.pilotZones.join(' · ')}
                </p>
              </div>

              <div className="space-y-1 text-sm">
                <p className="font-medium text-slate-900">Control Room Reference</p>
                <p className="text-slate-600">{activeDistrict.emergencyStation}</p>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  Emergency: {activeDistrict.controlRoomPhone}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-6">
              <button
                type="button"
                onClick={() => navigate('/navigation')}
                className="py-2.5 px-4 rounded-md bg-civic-navy text-white text-sm font-medium hover:bg-civic-blue transition-colors cursor-pointer"
              >
                Plan Safe Route
              </button>
              <button
                type="button"
                onClick={() => navigate('/analysis')}
                className="py-2.5 px-4 rounded-md border border-slate-300 text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer"
              >
                View Analytics
              </button>
            </div>
          </div>
        </div>

        {/* Direct District Buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {DISTRICT_LIST.map((d) => {
            const active = d.id === selectedDistrict;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDistrict(d.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-civic-navy text-white border-civic-navy'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                {d.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Core Modules Split */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/women_safety_transit_1797308923055.jpg"
                alt="Well-lit South Indian public transit corridor and active shops at early evening"
                referrerPolicy="no-referrer"
                className="w-full h-[360px] object-cover"
              />
            </div>
            <p className="text-xs text-slate-500 mt-3">
              SafeCity AI favors well-lit, populated corridors with mapped emergency infrastructure and active transit presence.
            </p>
          </div>

          <div className="lg:col-span-7 space-y-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-civic-navy">
                Built for Both Law Enforcement and Citizens
              </h2>
              <p className="text-slate-600 mt-2">
                Separate role-based consoles ensure police teams can review incidents and infrastructure while citizens access transparent safety routes and reporting tools.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2 pb-5 border-b border-slate-200">
                <div className="flex items-center gap-2 text-civic-navy font-semibold">
                  <Shield className="w-4 h-4" />
                  Police Operations Console
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Track crime records, review submitted citizen reports, update investigation status, and manage verified CCTV locations.
                </p>
              </div>
              <div className="space-y-2 pb-5 border-b border-slate-200">
                <div className="flex items-center gap-2 text-civic-navy font-semibold">
                  <Navigation className="w-4 h-4" />
                  Women Safety Navigation
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Compare alternative day/night routes with segment risk, streetlight density, CCTV counts, and nearby police or hospitals.
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-civic-navy font-semibold">
                  <BarChart3 className="w-4 h-4" />
                  Crime Pattern Analytics
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  District comparisons, time-of-day distributions, and architecture prepared for future Random Forest and DBSCAN services.
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-civic-navy font-semibold">
                  <FileText className="w-4 h-4" />
                  Citizen Reporting & Tracking
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Submit structured incident reports with location, category, and date, then track status updates transparently.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transparency & Data Governance */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="border border-slate-200 bg-white rounded-lg p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <h2 className="font-display text-lg font-bold text-civic-navy">
              Data Integrity & Machine Learning Readiness
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              This initial stage uses clearly labeled demonstration data to validate workflows. No fabricated records are represented as official Tamil Nadu Police or NCRB statistics. No ML models have been trained yet—route comparisons use a transparent weighted formula, with clean interfaces reserved for future Firebase, Python ML (Random Forest / DBSCAN), OSRM, and Overpass API integrations.
            </p>
          </div>
          <Link
            to="/about"
            className="px-4 py-2.5 rounded-md border border-slate-300 text-sm font-medium text-civic-navy hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Read Methodology
          </Link>
        </div>
      </section>
    </div>
  );
}

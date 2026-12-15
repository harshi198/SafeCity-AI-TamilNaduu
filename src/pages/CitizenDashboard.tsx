import React from 'react';
import { Link } from 'react-router-dom';
import { Navigation, FileText, Phone, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DISTRICT_DATA, SUPPORTED_DISTRICTS } from '../data/districts';
import { InteractiveMap } from '../components/InteractiveMap';
import { SupportedDistrict } from '../types/safecity';

export function CitizenDashboard() {
  const {
    user,
    selectedDistrict,
    setSelectedDistrict,
    crimeRecords,
    citizenReports,
    infrastructure,
  } = useApp();

  const districtInfo = DISTRICT_DATA[selectedDistrict];
  const districtCrimes = crimeRecords.filter((c) => c.district === selectedDistrict);
  const districtInfra = infrastructure.filter((i) => i.district === selectedDistrict);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">Citizen Safety Portal</p>
          <h1 className="font-display text-3xl font-bold text-civic-navy mt-1">
            Welcome, {user?.name || 'Citizen User'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Viewing public demonstration safety data for {districtInfo.name} ({districtInfo.tamilName}).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="cit-district" className="text-sm font-medium text-slate-700 whitespace-nowrap">
            District
          </label>
          <select
            id="cit-district"
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value as SupportedDistrict)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-medium text-civic-navy"
          >
            {SUPPORTED_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          to="/navigation"
          className="bg-civic-navy text-white rounded-lg p-6 hover:bg-civic-blue transition-colors flex flex-col justify-between gap-4"
        >
          <Navigation className="w-6 h-6 text-amber-300" />
          <div>
            <h2 className="font-display text-lg font-bold">Women Safety Navigation</h2>
            <p className="text-sm text-slate-200 mt-1">
              Compare day and night routes in {selectedDistrict} using explainable safety scores.
            </p>
          </div>
        </Link>

        <Link
          to="/report"
          className="bg-white border border-slate-200 rounded-lg p-6 hover:border-civic-blue transition-colors flex flex-col justify-between gap-4"
        >
          <FileText className="w-6 h-6 text-civic-blue" />
          <div>
            <h2 className="font-display text-lg font-bold text-civic-navy">Submit Incident Report</h2>
            <p className="text-sm text-slate-600 mt-1">
              Report safety concerns, harassment, poor lighting, or suspicious activity.
            </p>
          </div>
        </Link>

        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-4">
          <Phone className="w-6 h-6 text-risk-high" />
          <div>
            <h2 className="font-display text-lg font-bold text-civic-navy">Emergency Helplines</h2>
            <div className="mt-2 space-y-1 text-sm font-mono tabular-nums text-slate-700">
              <p>Police: 100 / 112</p>
              <p>Women Helpline: 181</p>
              <p>Ambulance: 108</p>
            </div>
          </div>
        </div>
      </div>

      {/* District Map & Public Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-civic-navy">
              Nearby Public Safety Overview · {selectedDistrict}
            </h2>
            <span className="text-xs text-slate-500">SAMPLE DATA</span>
          </div>
          <InteractiveMap
            center={districtInfo.center}
            zoom={districtInfo.defaultZoom}
            crimeRecords={districtCrimes}
            infrastructure={districtInfra}
            heightClass="h-[340px]"
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-civic-navy">
            Recent Public Incidents (Sample)
          </h2>
          <div className="divide-y divide-slate-200">
            {districtCrimes.slice(0, 4).map((rec) => (
              <div key={rec.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {rec.area}
                  </span>
                  <span className="font-mono tabular-nums">{rec.date}</span>
                </div>
                <p className="text-sm font-medium text-slate-900">{rec.category}</p>
                <p className="text-xs text-slate-600">{rec.timeWindow} · {rec.riskLevel} Risk</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Report Tracking Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-civic-navy">
            Submitted Report Tracking
          </h2>
          <Link to="/report" className="text-sm font-medium text-civic-blue hover:underline">
            New Report
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Report ID</th>
                <th className="py-3 px-4">District · Area</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Incident Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Police Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {citizenReports.map((rpt) => (
                <tr key={rpt.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono text-xs text-civic-navy whitespace-nowrap">
                    {rpt.id}
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {rpt.district} · {rpt.area}
                  </td>
                  <td className="py-3 px-4 text-slate-900 font-medium">{rpt.category}</td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600">
                    {rpt.incidentDate}
                  </td>
                  <td className="py-3 px-4 font-semibold text-civic-blue whitespace-nowrap">
                    {rpt.status}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {rpt.policeNotes || 'Pending desk review'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

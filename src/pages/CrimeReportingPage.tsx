import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DISTRICT_DATA, SUPPORTED_DISTRICTS } from '../data/districts';
import { CRIME_CATEGORIES } from '../data/sampleData';
import { CrimeCategory, SupportedDistrict } from '../types/safecity';

export function CrimeReportingPage() {
  const { user, selectedDistrict, submitCitizenReport, citizenReports } = useApp();

  const [district, setDistrict] = useState<SupportedDistrict>(selectedDistrict);
  const [area, setArea] = useState(DISTRICT_DATA[selectedDistrict].pilotZones[0]);
  const [category, setCategory] = useState<CrimeCategory>('Harassment & Stalking');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [incidentTime, setIncidentTime] = useState('19:30');
  const [locationText, setLocationText] = useState('');
  const [description, setDescription] = useState('');
  const [optionalEvidenceNote, setOptionalEvidenceNote] = useState('');
  const [reporterName, setReporterName] = useState(user?.name || '');
  const [reporterContact, setReporterContact] = useState(user?.phone || '');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleDistrictChange = (d: SupportedDistrict) => {
    setDistrict(d);
    setArea(DISTRICT_DATA[d].pilotZones[0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const created = submitCitizenReport({
      district,
      area,
      category,
      incidentDate,
      incidentTime,
      locationText: locationText.trim(),
      description: description.trim(),
      optionalEvidenceNote: optionalEvidenceNote.trim() || undefined,
      reporterName: reporterName.trim() || 'Anonymous Citizen',
      reporterContact: reporterContact.trim() || 'Not provided',
    });
    setSubmittedId(created.id);
    setLocationText('');
    setDescription('');
    setOptionalEvidenceNote('');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-6">
        <header className="border-b border-slate-200 pb-4">
          <p className="text-xs font-medium text-slate-500">Citizen Incident Intake (Local Demo Storage)</p>
          <h1 className="font-display text-3xl font-bold text-civic-navy mt-1">
            Report an Incident
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Submit non-emergency safety concerns within the five supported pilot districts. In an immediate emergency, dial 100, 112, or 181 directly.
          </p>
        </header>

        {submittedId && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-risk-low shrink-0 mt-0.5" />
            <div className="text-sm text-emerald-900">
              <p className="font-semibold">Report recorded in demo portal</p>
              <p className="mt-0.5">
                Tracking ID: <span className="font-mono font-semibold">{submittedId}</span>. You can review or update its status inside the Police Dashboard.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="rpt-district" className="text-sm font-medium text-slate-700">
                District
              </label>
              <select
                id="rpt-district"
                value={district}
                onChange={(e) => handleDistrictChange(e.target.value as SupportedDistrict)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {SUPPORTED_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="rpt-area" className="text-sm font-medium text-slate-700">
                Locality / Zone
              </label>
              <select
                id="rpt-area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {DISTRICT_DATA[district].pilotZones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1 space-y-1">
              <label htmlFor="rpt-cat" className="text-sm font-medium text-slate-700">
                Incident Category
              </label>
              <select
                id="rpt-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CrimeCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {CRIME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="rpt-date" className="text-sm font-medium text-slate-700">
                Incident Date
              </label>
              <input
                id="rpt-date"
                type="date"
                required
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="rpt-time" className="text-sm font-medium text-slate-700">
                Approximate Time
              </label>
              <input
                id="rpt-time"
                type="time"
                required
                value={incidentTime}
                onChange={(e) => setIncidentTime(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="rpt-loc" className="text-sm font-medium text-slate-700">
              Specific Location / Landmark
            </label>
            <input
              id="rpt-loc"
              type="text"
              required
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="e.g., Bus stop east exit, near streetlamp #14"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="rpt-desc" className="text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="rpt-desc"
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened or what safety hazard you noticed..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="rpt-evidence" className="text-sm font-medium text-slate-700">
              Optional Supporting Reference
            </label>
            <input
              id="rpt-evidence"
              type="text"
              value={optionalEvidenceNote}
              onChange={(e) => setOptionalEvidenceNote(e.target.value)}
              placeholder="Vehicle note, witness note, or reference file name (optional)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
            <div className="space-y-1">
              <label htmlFor="rpt-name" className="text-sm font-medium text-slate-700">
                Your Name (Optional)
              </label>
              <input
                id="rpt-name"
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Leave blank to submit anonymously"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="rpt-contact" className="text-sm font-medium text-slate-700">
                Contact Number (Optional)
              </label>
              <input
                id="rpt-contact"
                type="tel"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                placeholder="For follow-up updates"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-md bg-civic-navy text-white text-sm font-semibold hover:bg-civic-blue transition-colors cursor-pointer"
          >
            Submit Demonstration Report
          </button>
        </form>
      </div>

      {/* Live Tracking Column */}
      <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-civic-navy">Recent Reports & Status</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Synced locally with the Police Dashboard review queue
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {citizenReports.map((rpt) => (
            <div key={rpt.id} className="py-3.5 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-civic-navy">{rpt.id}</span>
                <span className="font-semibold text-civic-blue">{rpt.status}</span>
              </div>
              <p className="text-sm font-medium text-slate-900">{rpt.category}</p>
              <p className="text-xs text-slate-600">
                {rpt.district} · {rpt.area} · {rpt.incidentDate}
              </p>
              {rpt.policeNotes && (
                <p className="text-xs text-slate-500 pt-0.5">Note: {rpt.policeNotes}</p>
              )}
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

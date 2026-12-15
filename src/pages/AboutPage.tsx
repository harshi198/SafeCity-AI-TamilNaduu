import React from 'react';
import { SAMPLE_DATA_META } from '../data/sampleData';
import { DISTRICT_LIST } from '../data/districts';

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <header className="space-y-3 border-b border-slate-200 pb-8">
        <p className="text-xs font-medium text-slate-500">Platform Overview & Methodology</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-civic-navy">
          About SafeCity AI – Tamil Nadu
        </h1>
        <p className="text-base text-slate-600 max-w-3xl leading-relaxed">
          SafeCity AI is a public safety analysis and women safety navigation platform designed for Tamil Nadu. It connects police operational intelligence with accessible citizen tools while maintaining strict transparency around data provenance, pilot boundaries, and algorithmic scoring.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-civic-navy">
          Geographical Pilot Scope
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
          Although the platform carries state-level Tamil Nadu branding, detailed demonstration datasets and route corridors are intentionally restricted to five districts during this initial stage. Other Tamil Nadu districts are not represented with fabricated crime data.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {DISTRICT_LIST.map((d) => (
            <div key={d.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-semibold text-civic-navy">{d.name}</h3>
                <span className="text-xs text-slate-500">{d.tamilName}</span>
              </div>
              <p className="text-xs text-slate-600">{d.populationNote}</p>
              <p className="text-xs text-slate-500 pt-1">{d.pilotZones.join(', ')}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-slate-200">
        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold text-civic-navy">
            Transparent Route Scoring
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Women safety route comparisons currently use a transparent, rule-based weighted scoring algorithm—not a black-box machine learning model. Day and night travel modes dynamically adjust factor weights (for example, streetlight coverage carries higher weight during night travel).
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            Scores are strictly advisory indicators and must never be interpreted as a guarantee of personal safety.
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold text-civic-navy">
            Planned Machine Learning & APIs
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            No machine learning models have been trained in this frontend stage. The data schema and service layer are structured for future backend integration with:
          </p>
          <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
            <li>Random Forest classifier for Low / Medium / High crime risk prediction.</li>
            <li>DBSCAN clustering for geographical crime hotspot detection.</li>
            <li>Firebase Authentication & Firestore for persistent multi-user storage.</li>
            <li>OSRM routing API and OpenStreetMap Overpass API for live street data.</li>
          </ul>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-civic-navy">
          Data Sources & Integrity Statement
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">{SAMPLE_DATA_META.disclaimer}</p>
        <div className="pt-2">
          <p className="text-xs font-semibold text-slate-700 mb-2">Intended Future Data Integrations</p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 list-disc pl-5">
            {SAMPLE_DATA_META.plannedSources.map((src) => (
              <li key={src}>{src}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

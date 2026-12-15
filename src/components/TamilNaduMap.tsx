import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { DISTRICT_LIST } from '../data/districts';
import { SupportedDistrict } from '../types/safecity';

interface TamilNaduMapProps {
  selectedDistrict: SupportedDistrict;
  onSelectDistrict: (district: SupportedDistrict) => void;
  heightClass?: string;
}

// Approximate northern Tamil Nadu pilot corridor outline + other major reference cities (uncovered)
const UNCOVERED_CITIES: { name: string; lat: number; lng: number }[] = [
  { name: 'Coimbatore (Planned)', lat: 11.0168, lng: 76.9558 },
  { name: 'Madurai (Planned)', lat: 9.9252, lng: 78.1198 },
  { name: 'Tiruchirappalli (Planned)', lat: 10.7905, lng: 78.7047 },
  { name: 'Salem (Planned)', lat: 11.6643, lng: 78.146 },
  { name: 'Tirunelveli (Planned)', lat: 8.7139, lng: 77.7567 },
];

export function TamilNaduMap({
  selectedDistrict,
  onSelectDistrict,
  heightClass = 'h-[430px]',
}: TamilNaduMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [11.2, 78.8],
      zoom: 7,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = markersRef.current;
    if (!group) return;
    group.clearLayers();

    // Subtle shaded hull highlighting the 5-district northern Tamil Nadu pilot belt
    const pilotPolygon: L.LatLngExpression[] = [
      [13.38, 79.68],
      [13.36, 80.38],
      [12.56, 80.22],
      [12.55, 79.55],
      [12.78, 78.95],
      [13.18, 78.98],
    ];
    L.polygon(pilotPolygon, {
      color: '#0F4C81',
      weight: 2,
      fillColor: '#0F4C81',
      fillOpacity: 0.12,
      dashArray: '5 4',
    }).addTo(group);

    // Uncovered districts for geographic honesty
    UNCOVERED_CITIES.forEach((city) => {
      L.circleMarker([city.lat, city.lng], {
        radius: 5,
        color: '#64748b',
        weight: 1.5,
        fillColor: '#cbd5e1',
        fillOpacity: 0.7,
      })
        .bindTooltip(city.name, { direction: 'right', className: 'text-xs' })
        .addTo(group);
    });

    // Five supported pilot districts
    DISTRICT_LIST.forEach((d) => {
      const isSelected = d.id === selectedDistrict;
      const circle = L.circleMarker([d.center.lat, d.center.lng], {
        radius: isSelected ? 12 : 9,
        color: isSelected ? '#9A7B2C' : '#0B1F3A',
        weight: isSelected ? 3 : 2,
        fillColor: isSelected ? '#0F4C81' : '#1E40AF',
        fillOpacity: isSelected ? 0.95 : 0.78,
      });

      circle.bindTooltip(
        `<div style="font-family: 'Public Sans', sans-serif;">
          <strong>${d.name}</strong> (${d.tamilName})<br/>
          <span style="color:#475569;font-size:11px;">Pilot district · Sample data active</span>
        </div>`,
        { direction: 'top', offset: [0, -8] }
      );

      circle.on('click', () => {
        onSelectDistrict(d.id);
      });

      circle.addTo(group);
    });
  }, [selectedDistrict, onSelectDistrict]);

  return (
    <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-white">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-civic-navy">
            <span className="w-3 h-3 rounded-full bg-civic-blue border border-civic-navy inline-block" />
            Pilot Coverage (5 Districts)
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 border border-slate-500 inline-block" />
            Outside Pilot Phase
          </span>
        </div>
        <span className="text-slate-500">Click any highlighted marker to focus district</span>
      </div>
    </div>
  );
}

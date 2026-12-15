import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CrimeRecord, GeoPoint, InfrastructurePoint, SafetyRouteOption } from '../types/safecity';
import { distanceToRouteM } from '../services/routingService';

export interface MapLayerVisibility {
  hotspots: boolean;
  police: boolean;
  hospitals: boolean;
  pharmacies: boolean;
  cctv: boolean;
  streetlights: boolean;
  shops: boolean;
  transit: boolean;
}

interface InteractiveMapProps {
  center: GeoPoint;
  zoom?: number;
  crimeRecords?: CrimeRecord[];
  infrastructure?: InfrastructurePoint[];
  routes?: SafetyRouteOption[];
  selectedRouteId?: string;
  onSelectRoute?: (id: string) => void;
  layers?: MapLayerVisibility;
  focusPoint?: GeoPoint | null;
  focusLabel?: string;
  heightClass?: string;
}

const DEFAULT_LAYERS: MapLayerVisibility = {
  hotspots: true,
  police: true,
  hospitals: true,
  pharmacies: true,
  cctv: true,
  streetlights: true,
  shops: true,
  transit: true,
};

export function InteractiveMap({
  center,
  zoom = 12,
  crimeRecords = [],
  infrastructure = [],
  routes = [],
  selectedRouteId,
  onSelectRoute,
  layers = DEFAULT_LAYERS,
  focusPoint = null,
  focusLabel,
  heightClass = 'h-[420px]',
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    if (focusPoint) {
      mapRef.current.setView([focusPoint.lat, focusPoint.lng], 15, { animate: true });
      return;
    }
    if (routes.length > 0) {
      const allCoords: L.LatLngExpression[] = routes.flatMap((r) =>
        r.coordinates.map(([lat, lng]) => [lat, lng] as L.LatLngExpression)
      );
      if (allCoords.length > 1) {
        mapRef.current.fitBounds(L.latLngBounds(allCoords), { padding: [36, 36] });
        return;
      }
    }
    mapRef.current.setView([center.lat, center.lng], zoom, { animate: true });
  }, [center.lat, center.lng, zoom, routes, focusPoint]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // Draw routes (inactive first, active on top)
    const sortedRoutes = [...routes].sort((a, b) =>
      a.id === selectedRouteId ? 1 : b.id === selectedRouteId ? -1 : 0
    );

    sortedRoutes.forEach((route) => {
      const isSelected = route.id === selectedRouteId;
      const color =
        route.routeType === 'Safest Balanced'
          ? '#15803D'
          : route.routeType === 'Primary Arterial'
          ? '#0F4C81'
          : '#B45309';

      const line = L.polyline(route.coordinates, {
        color: isSelected ? color : '#64748b',
        weight: isSelected ? 6 : 3.5,
        opacity: isSelected ? 0.92 : 0.55,
        dashArray: isSelected ? undefined : '8 6',
      });

      line.bindTooltip(`${route.label} (${route.distanceKm} km)`, { sticky: true });
      if (onSelectRoute) {
        line.on('click', () => onSelectRoute(route.id));
      }
      line.addTo(group);

      if (isSelected && route.coordinates.length >= 2) {
        const start = route.coordinates[0];
        const end = route.coordinates[route.coordinates.length - 1];
        L.circleMarker(start, {
          radius: 7,
          color: '#0B1F3A',
          weight: 2.5,
          fillColor: '#ffffff',
          fillOpacity: 1,
        })
          .bindPopup(`<strong>Start:</strong> ${route.sourceName}`)
          .addTo(group);

        L.circleMarker(end, {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: '#0B1F3A',
          fillOpacity: 1,
        })
          .bindPopup(`<strong>Destination:</strong> ${route.destinationName}`)
          .addTo(group);
      }
    });

    // Optional segment focus highlight
    if (focusPoint) {
      L.circle([focusPoint.lat, focusPoint.lng], {
        radius: 260,
        color: '#0F4C81',
        weight: 2,
        dashArray: '4 4',
        fillColor: '#0F4C81',
        fillOpacity: 0.14,
      })
        .bindPopup(
          `<div><strong>Focused Segment</strong><div style="font-size:12px;color:#475569;">${focusLabel || 'Selected route segment'}</div></div>`
        )
        .addTo(group);
    }

    // Crime hotspot circles
    if (layers.hotspots) {
      crimeRecords.forEach((rec) => {
        const color =
          rec.riskLevel === 'High'
            ? '#B91C1C'
            : rec.riskLevel === 'Medium'
            ? '#B45309'
            : '#15803D';

        L.circle([rec.location.lat, rec.location.lng], {
          radius: rec.riskLevel === 'High' ? 420 : rec.riskLevel === 'Medium' ? 300 : 210,
          color,
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.22,
        })
          .bindPopup(
            `<div>
              <div style="font-weight:600;color:#0B1F3A;">${rec.category}</div>
              <div style="color:#475569;font-size:12px;">${rec.area}, ${rec.district} · ${rec.riskLevel} Risk</div>
              <div style="margin-top:4px;font-size:12px;">${rec.date} · ${rec.timeWindow}</div>
              <div style="margin-top:4px;font-size:11px;color:#b45309;">${rec.source}</div>
            </div>`
          )
          .addTo(group);
      });
    }

    // Infrastructure markers
    infrastructure.forEach((pt) => {
      if (pt.type === 'police_station' && !layers.police) return;
      if (pt.type === 'hospital' && !layers.hospitals) return;
      if (pt.type === 'pharmacy' && !layers.pharmacies) return;
      if (pt.type === 'cctv' && !layers.cctv) return;
      if (pt.type === 'streetlight' && !layers.streetlights) return;
      if (pt.type === 'shop' && !layers.shops) return;
      if ((pt.type === 'transit_stop' || pt.type === 'public_facility') && !layers.transit) {
        return;
      }

      const selectedRoute = routes.find((r) => r.id === selectedRouteId);
      const isOsm = pt.id.startsWith('OSM-');
      const distM = selectedRoute
        ? distanceToRouteM(pt.location, selectedRoute.coordinates)
        : null;

      const styleMap = {
        police_station: { color: '#0B1F3A', label: 'Police Station', symbol: 'P' },
        hospital: { color: '#DC2626', label: 'Hospital / Emergency', symbol: 'H' },
        cctv: {
          color: '#0F4C81',
          label: isOsm ? 'Unverified CCTV / Surveillance (OSM Tag)' : 'CCTV Node (Sample)',
          symbol: 'C',
        },
        streetlight: { color: '#CA8A04', label: 'Streetlight Corridor', symbol: 'L' },
        pharmacy: { color: '#0D9488', label: 'Pharmacy', symbol: '+' },
        shop: { color: '#7C3AED', label: 'Shops / Commercial', symbol: 'S' },
        transit_stop: { color: '#4F46E5', label: 'Public Transit Stop', symbol: 'T' },
        public_facility: { color: '#475569', label: 'Public Facility', symbol: 'F' },
      }[pt.type];

      const icon = L.divIcon({
        className: 'safecity-marker',
        html: `<div style="width:22px;height:22px;border-radius:9999px;background:${styleMap.color};color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.3);">${styleMap.symbol}</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      L.marker([pt.location.lat, pt.location.lng], { icon })
        .bindPopup(
          `<div style="max-width:240px;">
            <div style="font-weight:600;color:#0B1F3A;">${pt.name}</div>
            <div style="font-size:12px;color:#475569;">${styleMap.label}</div>
            <div style="margin-top:4px;font-size:11px;font-family:'IBM Plex Mono',monospace;color:#334155;">${pt.location.lat.toFixed(5)}, ${pt.location.lng.toFixed(5)}</div>
            ${distM !== null ? `<div style="margin-top:3px;font-size:12px;color:#0F4C81;font-weight:600;">~${distM} m from selected route</div>` : ''}
            <div style="margin-top:4px;font-size:12px;color:#475569;">${pt.details}</div>
            <div style="margin-top:5px;font-size:11px;color:${isOsm ? '#15803D' : '#B45309'};font-weight:600;">
              ${isOsm ? 'Source: OpenStreetMap (Live · Unverified)' : 'Source: DEMO DATA (Simulated)'}
            </div>
          </div>`
        )
        .addTo(group);
    });
  }, [crimeRecords, infrastructure, routes, selectedRouteId, layers, onSelectRoute, focusPoint, focusLabel]);

  return (
    <div className="rounded-lg overflow-hidden border border-slate-200 bg-white">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
}

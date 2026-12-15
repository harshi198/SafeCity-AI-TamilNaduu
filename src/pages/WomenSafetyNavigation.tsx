import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  Clock,
  Navigation,
  RefreshCw,
  Crosshair,
  ArrowLeftRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DISTRICT_DATA, SUPPORTED_DISTRICTS } from '../data/districts';
import {
  calculateRouteSafetyScore,
  compareRoutesExplanation,
} from '../services/safetyScoring';
import {
  attachLiveOverpassToRoutes,
  distanceToRouteM,
  fetchOsrmRoutes,
  fetchOverpassAlongRoute,
  fetchOverpassInfrastructure,
  geocodeLocation,
  GeocodeResult,
  getActiveOsrmEndpoint,
  getActiveOverpassEndpoint,
  isCustomOsrmConfigured,
  isWithinPilotCoverage,
  LocationSuggestion,
} from '../services/routingService';
import { LocationAutocomplete } from '../components/LocationAutocomplete';
import { InteractiveMap, MapLayerVisibility } from '../components/InteractiveMap';
import {
  GeoPoint,
  InfrastructurePoint,
  SafetyRouteOption,
  SupportedDistrict,
  TravelMode,
} from '../types/safecity';

type ReportTab = 'overview' | 'segments' | 'crime' | 'infra';

export function WomenSafetyNavigation() {
  const { selectedDistrict, setSelectedDistrict, crimeRecords, infrastructure } = useApp();

  const [sourceInput, setSourceInput] = useState('');
  const [destinationInput, setDestinationInput] = useState('');
  const [sourceCoords, setSourceCoords] = useState<GeoPoint | null>(null);
  const [destinationCoords, setDestinationCoords] = useState<GeoPoint | null>(null);
  const [coverageNotice, setCoverageNotice] = useState<string>('');
  const [travelMode, setTravelMode] = useState<TravelMode>('night');
  const [customRoutes, setCustomRoutes] = useState<SafetyRouteOption[] | null>(null);
  const [liveInfraPoints, setLiveInfraPoints] = useState<InfrastructurePoint[] | null>(null);
  const [inspectedFacility, setInspectedFacility] = useState<InfrastructurePoint | null>(null);
  const [overpassState, setOverpassState] = useState<'idle' | 'loading' | 'loaded' | 'empty' | 'error'>('idle');
  const [overpassError, setOverpassError] = useState<string>('');
  const [isLoadingLive, setIsLoadingLive] = useState(false);

  const activeRoutes = customRoutes ?? [];
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [expandedRouteId, setExpandedRouteId] = useState<string>('');
  const [activeReportTabs, setActiveReportTabs] = useState<Record<string, ReportTab>>({});
  const [focusSegment, setFocusSegment] = useState<{ point: GeoPoint; label: string } | null>(null);
  const [routeNotice, setRouteNotice] = useState('');
  const [apiDiagnostics, setApiDiagnostics] = useState<{
    geocoding: string;
    osrm: string;
    overpass: string;
    osrmOk?: boolean;
    overpassOk?: boolean;
  } | null>(null);

  const [layers, setLayers] = useState<MapLayerVisibility>({
    hotspots: true,
    police: true,
    hospitals: true,
    pharmacies: true,
    cctv: true,
    streetlights: true,
    shops: true,
    transit: true,
  });

  // Auto-load real OpenStreetMap infrastructure for the active district via Overpass API
  useEffect(() => {
    let cancelled = false;
    const loadDistrictOsm = async () => {
      setOverpassState('loading');
      setOverpassError('');
      const res = await fetchOverpassInfrastructure(
        selectedDistrict,
        DISTRICT_DATA[selectedDistrict].center,
        2000
      );
      if (cancelled) return;
      if (res.source === 'LIVE_OVERPASS' && res.points) {
        if (res.points.length === 0) {
          setLiveInfraPoints([]);
          setOverpassState('empty');
        } else {
          setLiveInfraPoints(res.points);
          setOverpassState('loaded');
        }
      } else {
        setLiveInfraPoints(null);
        setOverpassState('error');
        setOverpassError(res.statusMessage);
      }
    };
    void loadDistrictOsm();
    return () => {
      cancelled = true;
    };
  }, [selectedDistrict]);

  const handleRetryOverpass = async () => {
    setOverpassState('loading');
    setOverpassError('');
    const activeRoute = activeRoutes.find((r) => r.id === selectedRouteId) ?? activeRoutes[0];
    const midCoord = activeRoute?.coordinates[Math.floor(activeRoute.coordinates.length / 2)];
    const center = midCoord
      ? { lat: midCoord[0], lng: midCoord[1] }
      : DISTRICT_DATA[selectedDistrict].center;
    const res = await fetchOverpassInfrastructure(selectedDistrict, center, 2000);
    if (res.source === 'LIVE_OVERPASS' && res.points) {
      setLiveInfraPoints(res.points);
      setOverpassState(res.points.length === 0 ? 'empty' : 'loaded');
    } else {
      setLiveInfraPoints(null);
      setOverpassState('error');
      setOverpassError(res.statusMessage);
    }
  };

  const handleDistrictChange = (dist: SupportedDistrict) => {
    setSelectedDistrict(dist);
    setSourceInput('');
    setDestinationInput('');
    setSourceCoords(null);
    setDestinationCoords(null);
    setCustomRoutes(null);
    setLiveInfraPoints(null);
    setOverpassState('loading');
    setOverpassError('');
    setCoverageNotice('');
    setFocusSegment(null);
    setSelectedRouteId('');
    setExpandedRouteId('');
    setApiDiagnostics(null);
    setRouteNotice('');
  };

  const handleFindRoutes = (e: React.FormEvent) => {
    e.preventDefault();
    void handleQueryLiveData();
  };

  const handleSwapLocations = () => {
    const prevSrc = sourceInput;
    const prevSrcCoords = sourceCoords;
    setSourceInput(destinationInput);
    setSourceCoords(destinationCoords);
    setDestinationInput(prevSrc);
    setDestinationCoords(prevSrcCoords);
  };

  const handleQueryLiveData = async (
    overrideSrcText?: string,
    overrideDstText?: string,
    overrideSrcPt?: GeoPoint | null,
    overrideDstPt?: GeoPoint | null
  ) => {
    const srcText = (overrideSrcText ?? sourceInput).trim();
    const dstText = (overrideDstText ?? destinationInput).trim();
    const cachedSrc = overrideSrcPt !== undefined ? overrideSrcPt : sourceCoords;
    const cachedDst = overrideDstPt !== undefined ? overrideDstPt : destinationCoords;

    if (!srcText || !dstText) {
      setRouteNotice('Enter both a starting location and a destination to compare live routes.');
      return;
    }

    setIsLoadingLive(true);
    setOverpassState('loading');
    setOverpassError('');
    setCoverageNotice('');
    setFocusSegment(null);
    setRouteNotice('Geocoding source & destination via OpenStreetMap Nominatim...');

    const [srcGeo, dstGeo] = await Promise.all([
      cachedSrc
        ? Promise.resolve<GeocodeResult>({
            ok: true,
            point: cachedSrc,
            displayName: srcText,
            withinPilotCoverage: isWithinPilotCoverage(cachedSrc),
          })
        : geocodeLocation(srcText, selectedDistrict),
      cachedDst
        ? Promise.resolve<GeocodeResult>({
            ok: true,
            point: cachedDst,
            displayName: dstText,
            withinPilotCoverage: isWithinPilotCoverage(cachedDst),
          })
        : geocodeLocation(dstText, selectedDistrict),
    ]);

    if (!srcGeo.ok || !srcGeo.point || !dstGeo.ok || !dstGeo.point) {
      const geoErr = [
        !srcGeo.ok ? `Source: ${srcGeo.error}` : null,
        !dstGeo.ok ? `Destination: ${dstGeo.error}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      setCustomRoutes(null);
      setLiveInfraPoints(null);
      setOverpassState('idle');
      setApiDiagnostics({
        geocoding: `Failed — ${geoErr}`,
        osrm: 'Skipped (requires valid coordinates)',
        overpass: 'Skipped (requires generated route)',
        osrmOk: false,
        overpassOk: false,
      });
      setRouteNotice(
        `Could not geocode entered location(s). No fake live route generated. (${geoErr})`
      );
      setIsLoadingLive(false);
      return;
    }

    setSourceCoords(srcGeo.point);
    setDestinationCoords(dstGeo.point);

    const bothCovered =
      isWithinPilotCoverage(srcGeo.point) && isWithinPilotCoverage(dstGeo.point);
    setCoverageNotice(
      bothCovered
        ? 'Both locations fall within the 5-district pilot coverage corridor (Chennai, Chengalpattu, Tiruvallur, Kanchipuram, Vellore).'
        : 'One or both locations appear outside the 5-district pilot corridor. Live OSRM routing is still shown, without pilot district crime records.'
    );

    setRouteNotice('Querying OSRM for real alternative routes, geometry, and turn-by-turn steps...');
    const osrmRes = await fetchOsrmRoutes(
      selectedDistrict,
      srcText,
      dstText,
      srcGeo.point,
      dstGeo.point
    );

    if (!osrmRes.routes || osrmRes.routes.length === 0) {
      setCustomRoutes(null);
      setLiveInfraPoints(null);
      setOverpassState('idle');
      setApiDiagnostics({
        geocoding: `Succeeded (${srcGeo.point.lat.toFixed(4)}, ${srcGeo.point.lng.toFixed(4)} → ${dstGeo.point.lat.toFixed(4)}, ${dstGeo.point.lng.toFixed(4)})`,
        osrm: osrmRes.statusMessage,
        overpass: 'Skipped (no live route geometry returned)',
        osrmOk: false,
        overpassOk: false,
      });
      setRouteNotice(`${osrmRes.statusMessage} Predefined DEMO routes were NOT substituted as live results.`);
      setIsLoadingLive(false);
      return;
    }

    setRouteNotice(
      `Querying Overpass API along the entire ${osrmRes.routes[0].distanceKm} km route corridor...`
    );
    const overpassRes = await fetchOverpassAlongRoute(
      selectedDistrict,
      osrmRes.routes[0].coordinates,
      osrmRes.routes[0].distanceKm
    );

    const finalRoutes =
      overpassRes.points && overpassRes.points.length > 0
        ? attachLiveOverpassToRoutes(osrmRes.routes, overpassRes.points)
        : osrmRes.routes;

    setCustomRoutes(finalRoutes);
    setSelectedRouteId(finalRoutes[0].id);
    setExpandedRouteId(finalRoutes[0].id);

    if (overpassRes.source === 'LIVE_OVERPASS' && overpassRes.points) {
      setLiveInfraPoints(overpassRes.points);
      setOverpassState(overpassRes.points.length === 0 ? 'empty' : 'loaded');
    } else {
      setLiveInfraPoints(null);
      setOverpassState('error');
      setOverpassError(overpassRes.statusMessage);
    }

    setApiDiagnostics({
      geocoding: `Succeeded (${srcGeo.point.lat.toFixed(4)}, ${srcGeo.point.lng.toFixed(4)} → ${dstGeo.point.lat.toFixed(4)}, ${dstGeo.point.lng.toFixed(4)})`,
      osrm: osrmRes.statusMessage,
      overpass: overpassRes.statusMessage,
      osrmOk: true,
      overpassOk: overpassRes.source === 'LIVE_OVERPASS',
    });

    setRouteNotice(`${osrmRes.statusMessage} ${overpassRes.statusMessage}`);
    setIsLoadingLive(false);
  };

  const scoredRoutes = useMemo(() => {
    return activeRoutes
      .map((route) => {
        const dayScore = calculateRouteSafetyScore(route, 'day', {
          liveInfraPoints,
          district: selectedDistrict,
        });
        const nightScore = calculateRouteSafetyScore(route, 'night', {
          liveInfraPoints,
          district: selectedDistrict,
        });
        const activeScore = travelMode === 'night' ? nightScore : dayScore;
        return { route, score: activeScore, dayScore, nightScore };
      })
      .sort((a, b) => (b.score.totalScore ?? -1) - (a.score.totalScore ?? -1));
  }, [activeRoutes, travelMode, liveInfraPoints, selectedDistrict]);

  const comparisonNarrative =
    scoredRoutes.length >= 2
      ? compareRoutesExplanation(
          scoredRoutes[0].route,
          scoredRoutes[0].score,
          scoredRoutes[scoredRoutes.length - 1].route,
          scoredRoutes[scoredRoutes.length - 1].score
        )
      : scoredRoutes.length === 1
      ? 'Single live route returned by OSRM for this corridor. Inspect the segment breakdown and nearby facilities below.'
      : 'Enter any starting location and destination within Chennai, Chengalpattu, Tiruvallur, Kanchipuram, or Vellore to compare live routes.';

  const districtCrimes = crimeRecords.filter((c) => c.district === selectedDistrict);
  // Strictly use live Overpass OSM results when available; never substitute hardcoded sample infrastructure on failure.
  const districtInfra = liveInfraPoints ?? [];
  const sampleInfraCount = infrastructure.filter((i) => i.district === selectedDistrict).length;

  const selectedRouteObj = activeRoutes.find((r) => r.id === selectedRouteId) ?? activeRoutes[0] ?? null;

  const liveFacilitiesWithDistance = useMemo(() => {
    if (!liveInfraPoints || liveInfraPoints.length === 0) return [];
    return liveInfraPoints
      .map((pt) => ({
        point: pt,
        distanceM: selectedRouteObj
          ? distanceToRouteM(pt.location, selectedRouteObj.coordinates)
          : null,
      }))
      .sort((a, b) => (a.distanceM ?? 99999) - (b.distanceM ?? 99999));
  }, [liveInfraPoints, selectedRouteObj]);

  const markerCounts = useMemo(
    () => ({
      hotspots: districtCrimes.length,
      police: districtInfra.filter((i) => i.type === 'police_station').length,
      hospitals: districtInfra.filter((i) => i.type === 'hospital').length,
      pharmacies: districtInfra.filter((i) => i.type === 'pharmacy').length,
      cctv: districtInfra.filter((i) => i.type === 'cctv').length,
      streetlights: districtInfra.filter((i) => i.type === 'streetlight').length,
      shops: districtInfra.filter((i) => i.type === 'shop').length,
      transit: districtInfra.filter(
        (i) => i.type === 'transit_stop' || i.type === 'public_facility'
      ).length,
    }),
    [districtCrimes, districtInfra]
  );

  const toggleLayer = (key: keyof MapLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const getReportTab = (routeId: string): ReportTab => activeReportTabs[routeId] || 'segments';

  const setReportTab = (routeId: string, tab: ReportTab) => {
    setActiveReportTabs((prev) => ({ ...prev, [routeId]: tab }));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Dynamic Multi-Location Navigation · Live OSRM & NextGIS Overpass · 5-District Pilot Coverage
          </p>
          <h1 className="font-display text-3xl font-bold text-civic-navy mt-1">
            Women Safety Navigation
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Inspect segment-level crime proximity, distance to nearest police and emergency facilities, mapped safety infrastructure, and separate day/night travel profiles across the five supported Tamil Nadu districts.
          </p>
        </div>

        {/* Day / Night Mode Toggle */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setTravelMode('day')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              travelMode === 'day'
                ? 'bg-white text-civic-navy shadow-sm'
                : 'text-slate-600 hover:text-civic-navy'
            }`}
          >
            <Sun className="w-4 h-4" />
            Day Travel
          </button>
          <button
            type="button"
            onClick={() => setTravelMode('night')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              travelMode === 'night'
                ? 'bg-civic-navy text-white shadow-sm'
                : 'text-slate-600 hover:text-civic-navy'
            }`}
          >
            <Moon className="w-4 h-4" />
            Night Travel
          </button>
        </div>
      </div>

      {/* Data Source Transparency & Live API Readiness Bar */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
          <span>
            <strong className="text-civic-navy">Active Data:</strong>{' '}
            {customRoutes ? `LIVE OSRM (${customRoutes.length} route${customRoutes.length === 1 ? '' : 's'})` : 'Ready for dynamic search'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-civic-navy">OSRM:</strong>{' '}
            {isCustomOsrmConfigured() ? 'Custom Env' : 'Public'} ({getActiveOsrmEndpoint()})
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-civic-navy">Overpass:</strong>{' '}
            NextGIS Proxy ({getActiveOverpassEndpoint()})
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleQueryLiveData()}
            disabled={isLoadingLive}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-civic-blue text-civic-blue hover:bg-blue-50 font-medium cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLive ? 'animate-spin' : ''}`} />
            {isLoadingLive ? 'Querying APIs...' : 'Refresh Live Route'}
          </button>
        </div>
      </div>

      {apiDiagnostics && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-civic-navy">Nominatim Geocoding</p>
            <p className="text-slate-600 break-words">{apiDiagnostics.geocoding}</p>
          </div>
          <div className="space-y-1">
            <p
              className={`font-semibold ${
                apiDiagnostics.osrmOk ? 'text-risk-low' : 'text-risk-high'
              }`}
            >
              OSRM Routing ({apiDiagnostics.osrmOk ? 'Succeeded' : 'Failed'})
            </p>
            <p className="text-slate-600 break-words">{apiDiagnostics.osrm}</p>
          </div>
          <div className="space-y-1">
            <p
              className={`font-semibold ${
                apiDiagnostics.overpassOk ? 'text-risk-low' : 'text-risk-high'
              }`}
            >
              Overpass Infrastructure ({apiDiagnostics.overpassOk ? 'Succeeded' : 'Failed'})
            </p>
            <p className="text-slate-600 break-words">{apiDiagnostics.overpass}</p>
          </div>
        </div>
      )}

      {/* Dynamic Multi-Location Route Planner Form */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <form
          onSubmit={handleFindRoutes}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-2 space-y-1">
            <label htmlFor="nav-district" className="text-xs font-medium text-slate-600">
              District Context
            </label>
            <select
              id="nav-district"
              value={selectedDistrict}
              onChange={(e) => handleDistrictChange(e.target.value as SupportedDistrict)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md bg-white font-medium text-civic-navy"
            >
              {SUPPORTED_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <LocationAutocomplete
              id="nav-source"
              label="Starting Location (any locality/landmark)"
              value={sourceInput}
              placeholder="Any locality, street, bus stand, station..."
              onChange={(val) => {
                setSourceInput(val);
                setSourceCoords(null);
              }}
              onSelectSuggestion={(sug: LocationSuggestion) => {
                setSourceCoords(sug.point);
              }}
            />
          </div>

          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwapLocations}
              title="Swap source and destination"
              aria-label="Swap starting location and destination"
              className="w-full md:w-10 h-[42px] inline-flex items-center justify-center rounded-md border border-slate-300 bg-slate-50 text-civic-navy hover:bg-slate-100 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          <div className="md:col-span-3">
            <LocationAutocomplete
              id="nav-dest"
              label="Destination"
              value={destinationInput}
              placeholder="Any destination, landmark, facility..."
              onChange={(val) => {
                setDestinationInput(val);
                setDestinationCoords(null);
              }}
              onSelectSuggestion={(sug: LocationSuggestion) => {
                setDestinationCoords(sug.point);
              }}
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isLoadingLive}
              className="w-full h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-md bg-civic-navy text-white text-sm font-medium hover:bg-civic-blue transition-colors cursor-pointer disabled:opacity-60"
            >
              <Navigation className="w-4 h-4" />
              {isLoadingLive ? 'Routing...' : 'Compare Routes'}
            </button>
          </div>
        </form>

        <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
          Search any city, town, locality, street, bus stand, railway station, or landmark within the five pilot districts: Chennai, Chengalpattu, Tiruvallur, Kanchipuram, and Vellore.
        </p>

        {coverageNotice && (
          <p className="text-xs text-slate-600 pt-1">{coverageNotice}</p>
        )}
      </div>

      {routeNotice && (
        <p className="text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-md px-4 py-2.5">
          {routeNotice}
        </p>
      )}

      {/* Map + Layer Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          <InteractiveMap
            center={DISTRICT_DATA[selectedDistrict].center}
            zoom={DISTRICT_DATA[selectedDistrict].defaultZoom}
            crimeRecords={districtCrimes}
            infrastructure={districtInfra}
            routes={activeRoutes}
            selectedRouteId={selectedRouteId}
            onSelectRoute={(id) => {
              setSelectedRouteId(id);
              setExpandedRouteId(id);
              setFocusSegment(null);
            }}
            layers={layers}
            focusPoint={focusSegment?.point ?? null}
            focusLabel={focusSegment?.label}
            heightClass="h-[470px]"
          />

          {/* Live Overpass Feed Status Banner */}
          {overpassState === 'loading' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2.5 text-xs text-civic-navy flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
              Loading live OpenStreetMap infrastructure around {selectedDistrict} via Overpass API...
            </div>
          )}
          {overpassState === 'error' && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 text-xs text-red-900 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Live Overpass API Error:</strong> {overpassError} (Hardcoded sample markers are NOT substituted.)
              </span>
              <button
                type="button"
                onClick={handleRetryOverpass}
                className="px-2.5 py-1 rounded border border-red-300 bg-white text-red-800 font-medium hover:bg-red-50 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}
          {overpassState === 'empty' && (
            <div className="bg-slate-100 border border-slate-200 rounded-lg px-4 py-2.5 text-xs text-slate-700">
              No OpenStreetMap infrastructure nodes were returned within 2,000 m of {selectedDistrict}.
            </div>
          )}

          {/* 8 Distinct Category Layer Filters (Live OSM vs DEMO DATA separated) */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                Map Filters — Live OSM Infrastructure:{' '}
                <span className="font-mono text-risk-low">{districtInfra.length}</span>
                <span className="mx-2 text-slate-300">|</span>
                DEMO Crime Hotspots:{' '}
                <span className="font-mono text-risk-medium">{districtCrimes.length}</span>
                <span className="mx-2 text-slate-300">|</span>
                <span className="text-slate-500 font-normal">
                  Hidden sample infra: {sampleInfraCount}
                </span>
              </span>
              {focusSegment && (
                <button
                  type="button"
                  onClick={() => setFocusSegment(null)}
                  className="text-civic-blue font-medium hover:underline cursor-pointer"
                >
                  Clear Segment Focus
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[
                { key: 'hotspots', label: 'Crime Hotspots (DEMO)' },
                { key: 'police', label: 'Police Stations' },
                { key: 'hospitals', label: 'Hospitals' },
                { key: 'pharmacies', label: 'Pharmacies' },
                { key: 'cctv', label: 'Surveillance Tag (Unverified)' },
                { key: 'streetlights', label: 'Streetlights' },
                { key: 'shops', label: 'Shops' },
                { key: 'transit', label: 'Public Transit' },
              ].map((item) => {
                const k = item.key as keyof MapLayerVisibility;
                const active = layers[k];
                const count = markerCounts[k];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleLayer(k)}
                    className={`px-2.5 py-1.5 rounded border font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-civic-navy text-white border-civic-navy'
                        : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}{' '}
                    <span className={`font-mono ${active ? 'text-slate-200' : 'text-slate-400'}`}>
                      ({count > 0 ? count : 'N/A'})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live OpenStreetMap Facilities Near Selected Route Table */}
          {liveFacilitiesWithDistance.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-civic-navy">
                    Live OpenStreetMap Facilities ({liveFacilitiesWithDistance.length} returned)
                  </span>
                  <span className="ml-2 text-slate-500">
                    Click any facility to inspect all available OSM tags & verification status
                  </span>
                </div>
                <span className="text-risk-low font-medium">
                  Source: NextGIS Overpass (nwr)
                </span>
              </div>
              <div className="max-h-[280px] overflow-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Facility Name</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3">OSM Type</th>
                      <th className="py-2 px-3">Dist. to Route</th>
                      <th className="py-2 px-3">Verification</th>
                      <th className="py-2 px-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {liveFacilitiesWithDistance.slice(0, 100).map(({ point, distanceM }) => {
                      const isSelected = inspectedFacility?.id === point.id;
                      return (
                        <tr
                          key={point.id}
                          onClick={() => setInspectedFacility(isSelected ? null : point)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2 px-3 font-medium text-slate-900">{point.name}</td>
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                            {point.subcategory || point.type.replace('_', ' ')}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">
                            {point.osmType || 'node'}
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-civic-blue font-semibold whitespace-nowrap">
                            {distanceM !== null ? `${distanceM} m` : 'Data Not Available'}
                          </td>
                          <td className="py-2 px-3 text-amber-800 whitespace-nowrap">
                            {point.verificationStatus || 'Mapped – Not Independently Verified'}
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap font-medium text-civic-blue">
                            {isSelected ? 'Hide' : 'Inspect'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Detailed Facility Information Panel */}
              {inspectedFacility && (
                <div className="border-t border-slate-200 bg-slate-50/70 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-civic-navy">
                        {inspectedFacility.name}
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        {inspectedFacility.subcategory || inspectedFacility.type.replace('_', ' ')} ·{' '}
                        {inspectedFacility.osmType || 'node'}
                        {inspectedFacility.osmId ? ` #${inspectedFacility.osmId}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-1 rounded border border-amber-200 bg-amber-50 text-amber-900 font-medium">
                        {inspectedFacility.verificationStatus || 'Mapped – Not Independently Verified'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setInspectedFacility(null)}
                        className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2.5 bg-white border border-slate-200 rounded-md p-3">
                    <div>
                      <span className="text-slate-500 block">Coordinates</span>
                      <span className="font-mono text-slate-900">
                        {inspectedFacility.location.lat.toFixed(6)}, {inspectedFacility.location.lng.toFixed(6)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Address</span>
                      <span className="text-slate-900">
                        {inspectedFacility.address || 'Data Not Provided'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Phone Number</span>
                      <span className="text-slate-900">
                        {inspectedFacility.phone || 'Data Not Provided'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Opening Hours</span>
                      <span className="text-slate-900">
                        {inspectedFacility.openingHours || 'Data Not Provided'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Website</span>
                      {inspectedFacility.website && /^https?:\/\//i.test(inspectedFacility.website) ? (
                        <a
                          href={inspectedFacility.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-civic-blue underline break-all"
                        >
                          {inspectedFacility.website}
                        </a>
                      ) : (
                        <span className="text-slate-900">
                          {inspectedFacility.website || 'Data Not Provided'}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-500 block">Operator</span>
                      <span className="text-slate-900">
                        {inspectedFacility.operator || 'Data Not Provided'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Data Source</span>
                      <span className="text-slate-900">
                        {inspectedFacility.dataSource || 'OpenStreetMap via NextGIS Overpass'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Last Retrieved</span>
                      <span className="font-mono text-slate-900">
                        {inspectedFacility.retrievedAt
                          ? new Date(inspectedFacility.retrievedAt).toLocaleString()
                          : inspectedFacility.lastUpdated}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Emergency / Healthcare Tag</span>
                      <span className="text-slate-900">
                        {inspectedFacility.emergencyTag || 'Data Not Provided'}
                      </span>
                    </div>
                  </div>

                  {inspectedFacility.extraTags && Object.keys(inspectedFacility.extraTags).length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-md p-3">
                      <span className="text-slate-500 block mb-1.5 font-medium">Other Available OSM Tags</span>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-800">
                        {Object.entries(inspectedFacility.extraTags).map(([k, v]) => (
                          <span key={k} className="font-mono text-[11px]">
                            <strong>{k}:</strong> {v}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="text-[11px] text-slate-500">
                    Missing optional fields are shown as &ldquo;Data Not Provided&rdquo; and do not imply danger or safety. Mapped surveillance tags are not confirmed operational CCTV.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Comparison Summary Panel */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {travelMode === 'night' ? 'Night Travel Weighting Active' : 'Day Travel Weighting Active'}
            </p>
            <h2 className="font-display text-lg font-bold text-civic-navy mt-1">
              Why the Top Route Ranks Higher
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">{comparisonNarrative}</p>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Quick Route Ranking (Day vs Night)</p>
            {scoredRoutes.length === 0 && (
              <div className="p-4 rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-600 leading-relaxed">
                No predefined routes are shown. Enter any starting location and destination within the five pilot districts and click <strong>Compare Routes</strong> to generate live OSRM routes and fetch nearby OpenStreetMap infrastructure.
              </div>
            )}
            {scoredRoutes.map(({ route, score, dayScore, nightScore }, idx) => {
              const active = route.id === selectedRouteId;
              return (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => {
                    setSelectedRouteId(route.id);
                    setExpandedRouteId(route.id);
                    setFocusSegment(null);
                  }}
                  className={`w-full text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'border-civic-blue bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-500">
                        Rank #{idx + 1} · {route.routeType}
                      </p>
                      <p className="text-sm font-semibold text-civic-navy mt-0.5">{route.label}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-xl font-bold tabular-nums ${
                          score.totalScore === null
                            ? 'text-slate-500'
                            : score.confidence === 'Limited'
                            ? 'text-amber-700'
                            : score.totalScore >= 76
                            ? 'text-risk-low'
                            : score.totalScore >= 58
                            ? 'text-risk-medium'
                            : 'text-risk-high'
                        }`}
                      >
                        {score.totalScore === null ? 'N/A' : score.totalScore}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {score.totalScore === null
                          ? 'Unavailable'
                          : `${score.dataCoveragePct}% cov · ${score.confidence}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 mt-2 font-mono tabular-nums">
                    <span>{route.distanceKm} km</span>
                    <span aria-hidden="true">·</span>
                    <span>~{route.durationMin} min</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Day {dayScore.totalScore ?? 'N/A'} · Night {nightScore.totalScore ?? 'N/A'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-4 flex items-start gap-2 text-xs text-slate-600">
            <AlertTriangle className="w-4 h-4 text-risk-medium shrink-0 mt-0.5" />
            <p>
              Estimated safety scores are advisory decision-support indicators derived from a transparent weighted formula and {customRoutes ? 'live route geometry' : 'DEMO DATA'}. They do not guarantee personal safety.
            </p>
          </div>
        </aside>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-civic-navy">
            Route Safety Comparison Matrix
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Direct comparison of day/night estimated scores, crime indicators, surveillance, lighting, and emergency access ({customRoutes ? 'LIVE OSRM' : 'DEMO DATA'})
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Route Option</th>
                <th className="py-3 px-4">Day Score</th>
                <th className="py-3 px-4">Night Score</th>
                <th className="py-3 px-4">Distance / Time</th>
                <th className="py-3 px-4">Nearby Incidents</th>
                <th className="py-3 px-4">CCTV</th>
                <th className="py-3 px-4">Streetlight Idx</th>
                <th className="py-3 px-4">Nearest Police</th>
                <th className="py-3 px-4">Nearest Hospital</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {scoredRoutes.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 px-4 text-center text-sm text-slate-500">
                    No routes generated yet. Enter any starting location and destination above and click <strong>Compare Routes</strong>.
                  </td>
                </tr>
              ) : (
                scoredRoutes.map(({ route, dayScore, nightScore }) => (
                  <tr
                    key={route.id}
                    onClick={() => {
                      setSelectedRouteId(route.id);
                      setExpandedRouteId(route.id);
                    }}
                    className={`cursor-pointer transition-colors ${
                      selectedRouteId === route.id ? 'bg-blue-50/40' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-medium text-civic-navy">{route.label}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div className="font-semibold text-slate-800">
                        {dayScore.totalScore === null ? 'N/A' : `${dayScore.totalScore} / 100`}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {dayScore.dataCoveragePct}% cov · {dayScore.confidence}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <div
                        className={`font-bold ${
                          nightScore.totalScore === null
                            ? 'text-slate-500'
                            : nightScore.confidence === 'Limited'
                            ? 'text-amber-700'
                            : nightScore.totalScore >= 76
                            ? 'text-risk-low'
                            : nightScore.totalScore >= 58
                            ? 'text-risk-medium'
                            : 'text-risk-high'
                        }`}
                      >
                        {nightScore.totalScore === null ? 'N/A' : `${nightScore.totalScore} / 100`}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {nightScore.dataCoveragePct}% cov · {nightScore.confidence}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {route.distanceKm} km · {route.durationMin} min
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {route.isLiveOsrm ? 'Not Available' : route.nearbyCrimeCount}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {route.isLiveOsrm
                        ? overpassState === 'loaded'
                          ? `${route.infrastructureSummary.cctvCount} (unverified OSM)`
                          : 'Not Available'
                        : route.infrastructureSummary.cctvCount}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {route.isLiveOsrm
                        ? overpassState === 'loaded'
                          ? `${route.infrastructureSummary.streetlightDensity} (mapped OSM)`
                          : 'Not Available'
                        : `${route.infrastructureSummary.streetlightDensity} / 100`}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700">
                      {route.infrastructureSummary.policeStations[0]
                        ? `${route.infrastructureSummary.policeStations[0].distanceM} m`
                        : 'Not Available'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700">
                      {route.infrastructureSummary.hospitals[0]
                        ? `${route.infrastructureSummary.hospitals[0].distanceM} m`
                        : 'Not Available'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Expandable Detailed Route Intelligence Reports */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-civic-navy">
            Detailed Route Intelligence Reports
          </h2>
          <p className="text-xs text-slate-500">
            Expand any route to inspect segments, crime records, emergency distances, and day/night advisories.
          </p>
        </div>

        {scoredRoutes.length === 0 && (
          <div className="bg-white border border-dashed border-slate-300 rounded-lg px-6 py-8 text-center text-sm text-slate-500">
            Detailed road-by-road, facility, lighting, and day/night safety reports will appear here after you run a live route search.
          </div>
        )}
        {scoredRoutes.map(({ route, score, dayScore, nightScore }) => {
          const isExpanded = expandedRouteId === route.id;
          const currentTab = getReportTab(route.id);
          const nearbyIncidents = crimeRecords.filter((c) => route.nearbyCrimeIds.includes(c.id));

          return (
            <div key={route.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  setExpandedRouteId(isExpanded ? '' : route.id);
                  setSelectedRouteId(route.id);
                }}
                className="w-full px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-civic-blue">{route.routeType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{route.distanceKm} km</span>
                    <span aria-hidden="true">·</span>
                    <span>Est. {route.durationMin} min</span>
                    <span aria-hidden="true">·</span>
                    <span>{route.segments.length} segment(s)</span>
                    <span aria-hidden="true">·</span>
                    <span>{route.dataSourceLabel || 'DEMO DATA'}</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-civic-navy">{route.label}</h3>
                  <p className="text-xs text-slate-600">
                    {route.sourceName} → {route.destinationName}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p
                      className={`font-mono text-2xl font-bold tabular-nums ${
                        score.totalScore === null
                          ? 'text-slate-500'
                          : score.confidence === 'Limited'
                          ? 'text-amber-700'
                          : score.totalScore >= 76
                          ? 'text-risk-low'
                          : score.totalScore >= 58
                          ? 'text-risk-medium'
                          : 'text-risk-high'
                      }`}
                    >
                      {score.totalScore === null ? 'N/A' : `${score.totalScore}/100`}
                    </p>
                    <p className="text-xs text-slate-500">
                      {travelMode === 'night' ? 'Night' : 'Day'} · {score.confidence} ({score.dataCoveragePct}% cov)
                    </p>
                    <p className="text-[11px] font-mono text-slate-400">
                      Day {dayScore.totalScore ?? 'N/A'} | Night {nightScore.totalScore ?? 'N/A'}
                    </p>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-5 h-5 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-500" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-slate-200 bg-slate-50/40">
                  {/* Inner Report Tabs */}
                  <div className="px-6 pt-4 border-b border-slate-200 bg-white flex flex-wrap gap-2">
                    {[
                      { id: 'segments', label: `Segment Breakdown (${route.segments.length})` },
                      { id: 'overview', label: 'Route & Directions' },
                      { id: 'crime', label: `Crime Intelligence (${nearbyIncidents.length})` },
                      { id: 'infra', label: 'Infrastructure & Day/Night' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setReportTab(route.id, tab.id as ReportTab)}
                        className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                          currentTab === tab.id
                            ? 'border-civic-blue text-civic-navy'
                            : 'border-transparent text-slate-500 hover:text-civic-navy'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-6">
                    {/* TAB 1: Segment-by-Segment Intelligence Table */}
                    {currentTab === 'segments' && (
                      <div className="space-y-4">
                        <p className="text-xs text-slate-600">
                          Every road or neighbourhood crossed, including risk classification, hotspot proximity, distance to nearest police station and emergency facility, and day/night travel advisories.
                        </p>
                        <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                              <tr>
                                <th className="py-3 px-3.5">Road / Segment & Area</th>
                                <th className="py-3 px-3.5">Risk & Hotspot Proximity</th>
                                <th className="py-3 px-3.5">Lighting / CCTV</th>
                                <th className="py-3 px-3.5">Nearest Police</th>
                                <th className="py-3 px-3.5">Nearest Emergency</th>
                                <th className="py-3 px-3.5">
                                  {travelMode === 'night' ? 'Night Advisory' : 'Day Advisory'}
                                </th>
                                <th className="py-3 px-3.5 text-right">Map</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 align-top">
                              {route.segments.map((seg) => (
                                <tr key={seg.id} className="hover:bg-slate-50">
                                  <td className="py-3.5 px-3.5 min-w-[180px]">
                                    <p className="font-semibold text-civic-navy">{seg.name}</p>
                                    <p className="text-slate-500 mt-0.5">
                                      {seg.area} · {seg.distanceKm} km
                                    </p>
                                    <p className="text-[11px] text-amber-800 mt-1">
                                      Source: {seg.dataSource}
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-3.5 min-w-[160px]">
                                    <p
                                      className={`font-semibold ${
                                        seg.riskLevel === 'High'
                                          ? 'text-risk-high'
                                          : seg.riskLevel === 'Medium'
                                          ? 'text-risk-medium'
                                          : 'text-risk-low'
                                      }`}
                                    >
                                      {seg.riskLevel} Risk
                                    </p>
                                    <p className="text-slate-600 mt-0.5">{seg.hotspotProximity}</p>
                                  </td>
                                  <td className="py-3.5 px-3.5 whitespace-nowrap">
                                    <p className="text-slate-800 font-medium">
                                      {seg.streetlightCoverage} Lighting
                                    </p>
                                    <p className="text-slate-500 font-mono mt-0.5">
                                      {seg.cctvCount} CCTV
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-3.5 min-w-[150px]">
                                    <p className="text-slate-800 font-medium">
                                      {seg.nearestPoliceName}
                                    </p>
                                    <p className="text-slate-600 font-mono tabular-nums mt-0.5">
                                      {seg.nearestPoliceDistanceM !== null
                                        ? `${seg.nearestPoliceDistanceM} m away`
                                        : 'Not Available'}
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-3.5 min-w-[155px]">
                                    <p className="text-slate-800 font-medium">
                                      {seg.nearestEmergencyName}
                                    </p>
                                    <p className="text-slate-600 font-mono tabular-nums mt-0.5">
                                      {seg.nearestEmergencyDistanceM !== null
                                        ? `${seg.nearestEmergencyDistanceM} m away`
                                        : 'Not Available'}
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-3.5 min-w-[180px] text-slate-600 leading-relaxed">
                                    {travelMode === 'night' ? seg.nightAdvisory : seg.dayAdvisory}
                                  </td>
                                  <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                                    {seg.center ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setFocusSegment({
                                            point: seg.center!,
                                            label: `${seg.name} (${seg.riskLevel} Risk)`,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 text-civic-navy hover:bg-slate-100 font-medium cursor-pointer"
                                      >
                                        <Crosshair className="w-3.5 h-3.5" />
                                        Focus
                                      </button>
                                    ) : (
                                      <span className="text-slate-400">N/A</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* TAB 2: Complete Route Info & Turn-by-Turn */}
                    {currentTab === 'overview' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                        <div className="lg:col-span-5 space-y-4">
                          <h4 className="font-display text-base font-bold text-civic-navy border-b border-slate-200 pb-2">
                            Complete Route Summary
                          </h4>
                          <dl className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <dt className="text-xs text-slate-500">Starting Location</dt>
                              <dd className="font-medium text-slate-900 mt-0.5">{route.sourceName}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-500">Destination</dt>
                              <dd className="font-medium text-slate-900 mt-0.5">{route.destinationName}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-500">Total Distance</dt>
                              <dd className="font-mono font-semibold text-civic-navy mt-0.5">
                                {route.distanceKm} km
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-500">Estimated Travel Time</dt>
                              <dd className="font-mono font-semibold text-civic-navy mt-0.5">
                                ~{route.durationMin} min
                              </dd>
                            </div>
                          </dl>
                          <div className="space-y-1.5 text-sm pt-2 border-t border-slate-200">
                            <p className="text-xs text-slate-500">Major Roads & Streets Covered</p>
                            <p className="text-slate-800">{route.majorRoads.join(' · ')}</p>
                          </div>
                          <div className="space-y-1.5 text-sm">
                            <p className="text-xs text-slate-500">Neighbourhoods Crossed</p>
                            <p className="text-slate-800">{route.neighborhoods.join(' → ')}</p>
                          </div>
                        </div>

                        <div className="lg:col-span-7 space-y-3">
                          <h4 className="font-display text-base font-bold text-civic-navy border-b border-slate-200 pb-2">
                            Turn-by-Turn Directions
                          </h4>
                          <ol className="space-y-3">
                            {route.directions.map((step) => (
                              <li
                                key={step.step}
                                className="bg-white border border-slate-200 rounded-md p-3.5 text-sm text-slate-700 flex items-start gap-3"
                              >
                                <span className="font-mono text-xs font-bold text-civic-blue mt-0.5 w-6 shrink-0">
                                  {step.step}.
                                </span>
                                <div className="flex-1">
                                  <p className="font-medium text-slate-900">{step.instruction}</p>
                                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                                    {step.road} · {step.distanceKm} km
                                  </p>
                                </div>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    )}

                    {/* TAB 3: Historical Crime Intelligence */}
                    {currentTab === 'crime' && (
                      <div className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                          <div className="bg-white border border-slate-200 rounded-md p-4 space-y-1">
                            <p className="text-xs text-slate-500">Incident Frequency</p>
                            <p className="text-slate-800">{route.crimeFrequencyNote}</p>
                          </div>
                          <div className="bg-white border border-slate-200 rounded-md p-4 space-y-1">
                            <p className="text-xs text-slate-500">Hotspot Proximity</p>
                            <p className="text-slate-800">{route.hotspotProximityNote}</p>
                          </div>
                          <div className="bg-white border border-slate-200 rounded-md p-4 space-y-1">
                            <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> Time-Based Pattern
                            </p>
                            <p className="text-slate-800">{route.timePatternNote}</p>
                          </div>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between text-xs">
                            <span className="font-semibold text-civic-navy">
                              Historical Crime Records Near Route
                            </span>
                            <span className="text-amber-800 font-medium">
                              {route.isLiveOsrm ? 'Live Crime API Not Connected' : 'DEMO DATA'}
                            </span>
                          </div>
                          {nearbyIncidents.length === 0 ? (
                            <p className="p-5 text-sm text-slate-500">
                              Not Available — no linked crime records are mapped for this corridor in the current dataset.
                            </p>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                                  <tr>
                                    <th className="py-2.5 px-4">Date</th>
                                    <th className="py-2.5 px-4">Category</th>
                                    <th className="py-2.5 px-4">Area</th>
                                    <th className="py-2.5 px-4">Time Window</th>
                                    <th className="py-2.5 px-4">Risk Tier</th>
                                    <th className="py-2.5 px-4">Source</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                  {nearbyIncidents.map((inc) => (
                                    <tr key={inc.id}>
                                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">
                                        {inc.date}
                                      </td>
                                      <td className="py-2.5 px-4 font-medium text-slate-900">
                                        {inc.category}
                                      </td>
                                      <td className="py-2.5 px-4 text-slate-700">{inc.area}</td>
                                      <td className="py-2.5 px-4 text-slate-600">{inc.timeWindow}</td>
                                      <td
                                        className={`py-2.5 px-4 font-semibold ${
                                          inc.riskLevel === 'High'
                                            ? 'text-risk-high'
                                            : inc.riskLevel === 'Medium'
                                            ? 'text-risk-medium'
                                            : 'text-risk-low'
                                        }`}
                                      >
                                        {inc.riskLevel}
                                      </td>
                                      <td className="py-2.5 px-4 text-amber-800">
                                        {inc.source} (DEMO DATA)
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* TAB 4: Safety Infrastructure + Day/Night Comparison + Score Breakdown */}
                    {currentTab === 'infra' && (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="space-y-5">
                          <h4 className="font-display text-base font-bold text-civic-navy border-b border-slate-200 pb-2">
                            Safety Infrastructure Summary
                          </h4>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                            {[
                              { label: 'CCTV Nodes', val: route.infrastructureSummary.cctvCount },
                              {
                                label: 'Light Index',
                                val: route.infrastructureSummary.streetlightDensity
                                  ? `${route.infrastructureSummary.streetlightDensity}/100`
                                  : 0,
                              },
                              { label: 'Pharmacies', val: route.infrastructureSummary.pharmacies },
                              {
                                label: 'Shops / Food',
                                val: route.infrastructureSummary.shopsRestaurants,
                              },
                              { label: 'Transit Stops', val: route.infrastructureSummary.transitStops },
                              {
                                label: 'Public Places',
                                val: route.infrastructureSummary.publicFacilities,
                              },
                              {
                                label: 'Police Desks',
                                val: route.infrastructureSummary.policeStations.length,
                              },
                              {
                                label: 'Hospitals',
                                val: route.infrastructureSummary.hospitals.length,
                              },
                            ].map((stat) => (
                              <div key={stat.label} className="bg-white border border-slate-200 rounded p-3">
                                <p className="font-mono text-base font-bold text-civic-navy tabular-nums">
                                  {stat.val === 0 ? 'N/A' : stat.val}
                                </p>
                                <p className="text-[11px] text-slate-500">{stat.label}</p>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-slate-700">Nearby Police Stations</p>
                            {route.infrastructureSummary.policeStations.length === 0 ? (
                              <p className="text-xs text-slate-500">Not Available</p>
                            ) : (
                              route.infrastructureSummary.policeStations.map((ps) => (
                                <p
                                  key={ps.name}
                                  className="flex items-center justify-between text-xs bg-white border border-slate-200 rounded px-3 py-2"
                                >
                                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                                    <ShieldCheck className="w-3.5 h-3.5 text-civic-blue" />
                                    {ps.name}
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-600">
                                    {ps.distanceM} m
                                  </span>
                                </p>
                              ))
                            )}

                            <p className="text-xs font-semibold text-slate-700 pt-2">
                              Hospitals & Emergency Facilities
                            </p>
                            {route.infrastructureSummary.hospitals.length === 0 ? (
                              <p className="text-xs text-slate-500">Not Available</p>
                            ) : (
                              route.infrastructureSummary.hospitals.map((h) => (
                                <p
                                  key={h.name}
                                  className="flex items-center justify-between text-xs bg-white border border-slate-200 rounded px-3 py-2"
                                >
                                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                                    <MapPin className="w-3.5 h-3.5 text-risk-high" />
                                    {h.name}
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-600">
                                    {h.distanceM} m
                                  </span>
                                </p>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="space-y-5">
                          <h4 className="font-display text-base font-bold text-civic-navy border-b border-slate-200 pb-2">
                            Day vs Night Travel Profile
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div className="bg-white border border-slate-200 rounded p-4 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-civic-navy inline-flex items-center gap-1">
                                  <Sun className="w-3.5 h-3.5 text-amber-600" /> Day Travel
                                </span>
                                <span className="font-mono font-bold text-civic-navy">
                                  {dayScore.totalScore === null ? 'N/A' : `${dayScore.totalScore}/100`}
                                </span>
                              </div>
                              <p className="text-[11px] font-mono text-slate-500">
                                Coverage: {dayScore.dataCoveragePct}% · Confidence: {dayScore.confidence} · Raw: {dayScore.rawWeightedPoints} pts
                              </p>
                              <p className="text-slate-600 leading-relaxed">
                                {route.dayTravelNotes || 'Advisory derived strictly from available verified/district data. Missing or unverified items show N/A.'}
                              </p>
                            </div>
                            <div className="bg-white border border-slate-200 rounded p-4 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-civic-navy inline-flex items-center gap-1">
                                  <Moon className="w-3.5 h-3.5 text-civic-blue" /> Night Travel
                                </span>
                                <span className="font-mono font-bold text-civic-navy">
                                  {nightScore.totalScore === null ? 'N/A' : `${nightScore.totalScore}/100`}
                                </span>
                              </div>
                              <p className="text-[11px] font-mono text-slate-500">
                                Coverage: {nightScore.dataCoveragePct}% · Confidence: {nightScore.confidence} · Raw: {nightScore.rawWeightedPoints} pts
                              </p>
                              <p className="text-slate-600 leading-relaxed">
                                {route.nightTravelNotes || 'Advisory derived strictly from available verified/district data. Missing or unverified items show N/A.'}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-3 text-xs pt-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-semibold text-slate-700">
                                Transparent Weighted Formula ({travelMode === 'night' ? 'Night: 40/20/10/15/15' : 'Day: 40/20/15/15/10'})
                              </p>
                              <span className="text-[11px] font-mono text-slate-500">
                                {score.dataCoveragePct}% data coverage · {score.confidence} confidence
                              </span>
                            </div>
                            <div className="space-y-2.5">
                              {score.factors.map((f) => (
                                <div key={f.key} className="bg-white border border-slate-200 rounded p-2.5 space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-800">
                                    <span className="font-medium">
                                      {f.label}{' '}
                                      <span className="text-slate-400 font-normal">
                                        ({Math.round(f.weight * 100)}%)
                                      </span>
                                    </span>
                                    <span className="font-mono font-semibold tabular-nums">
                                      {f.available ? `${f.score}/100 → +${f.contribution} pts` : 'N/A (excluded)'}
                                    </span>
                                  </div>
                                  <div className="h-1.5 bg-slate-200 rounded overflow-hidden">
                                    <div
                                      className={`h-full ${f.available ? 'bg-civic-blue' : 'bg-slate-300'}`}
                                      style={{ width: `${f.available && f.score !== null ? f.score : 0}%` }}
                                    />
                                  </div>
                                  <div className="text-[11px] text-slate-500 flex flex-wrap justify-between gap-1">
                                    <span>{f.statusNote}</span>
                                    <span className="font-medium text-slate-600 shrink-0">{f.dataSource}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

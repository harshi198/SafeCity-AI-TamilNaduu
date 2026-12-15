import {
  GeoPoint,
  InfrastructurePoint,
  InfrastructureType,
  SafetyRouteOption,
  SupportedDistrict,
} from '../types/safecity';

const DEFAULT_OSRM_URL = 'https://router.project-osrm.org';
const OVERPASS_PROXY_URL = '/api/overpass';
const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';

const OSRM_BASE_URL = (import.meta.env.VITE_OSRM_BASE_URL || DEFAULT_OSRM_URL).replace(/\/$/, '');

// Simple in-memory caches to reduce repeated requests and avoid rate limits
const geocodeCache = new Map<string, GeocodeResult>();
const suggestionCache = new Map<string, LocationSuggestion[]>();
const overpassSegmentCache = new Map<string, { ok: boolean; points: InfrastructurePoint[]; error?: string }>();

export function getActiveOsrmEndpoint(): string {
  return OSRM_BASE_URL;
}

export function getActiveOverpassEndpoint(): string {
  return OVERPASS_PROXY_URL;
}

export function isCustomOsrmConfigured(): boolean {
  return Boolean(import.meta.env.VITE_OSRM_BASE_URL);
}

export function isCustomOverpassConfigured(): boolean {
  return true;
}

/**
 * Checks whether coordinates fall within the bounding corridor of the 5 supported pilot districts:
 * Chennai, Chengalpattu, Tiruvallur, Kanchipuram, and Vellore.
 */
export function isWithinPilotCoverage(point: GeoPoint): boolean {
  return point.lat >= 12.4 && point.lat <= 13.55 && point.lng >= 78.7 && point.lng <= 80.45;
}

/**
 * Haversine distance in meters between two WGS84 coordinates.
 */
export function haversineDistanceM(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) *
      Math.cos(toRad(b.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)));
}

export function findNearestPoint(
  origin: GeoPoint,
  points: InfrastructurePoint[]
): { name: string; distanceM: number } | null {
  if (points.length === 0) return null;
  let best = { name: points[0].name, distanceM: haversineDistanceM(origin, points[0].location) };
  for (let i = 1; i < points.length; i++) {
    const d = haversineDistanceM(origin, points[i].location);
    if (d < best.distanceM) {
      best = { name: points[i].name, distanceM: d };
    }
  }
  return best;
}

/**
 * Computes minimum Haversine distance (meters) from a point to the vertices of a route polyline.
 */
export function distanceToRouteM(point: GeoPoint, routeCoords: [number, number][]): number | null {
  if (!routeCoords || routeCoords.length === 0) return null;
  let min = Infinity;
  // Subsample very long polylines for snappy UI performance while keeping accuracy
  const step = routeCoords.length > 400 ? Math.floor(routeCoords.length / 250) : 1;
  for (let i = 0; i < routeCoords.length; i += step) {
    const d = haversineDistanceM(point, { lat: routeCoords[i][0], lng: routeCoords[i][1] });
    if (d < min) min = d;
  }
  const last = routeCoords[routeCoords.length - 1];
  const dLast = haversineDistanceM(point, { lat: last[0], lng: last[1] });
  if (dLast < min) min = dLast;
  return min === Infinity ? null : min;
}

/**
 * Divides a route polyline into evenly spaced corridor sample points for full-route Overpass queries.
 */
export function sampleRouteCorridorPoints(
  coords: [number, number][],
  distanceKm: number
): GeoPoint[] {
  if (!coords || coords.length === 0) return [];
  const count = distanceKm > 45 ? 4 : distanceKm > 18 ? 3 : 2;
  if (coords.length <= count) {
    return coords.map(([lat, lng]) => ({ lat, lng }));
  }
  const samples: GeoPoint[] = [];
  for (let i = 0; i < count; i++) {
    const ratio = (i + 0.5) / count;
    const idx = Math.min(coords.length - 1, Math.floor(ratio * coords.length));
    samples.push({ lat: coords[idx][0], lng: coords[idx][1] });
  }
  return samples;
}

export interface LocationSuggestion {
  placeId: string;
  label: string;
  shortName: string;
  point: GeoPoint;
  withinPilotCoverage: boolean;
}

export async function searchLocationSuggestions(rawQuery: string): Promise<LocationSuggestion[]> {
  const cleaned = rawQuery.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 3) return [];

  const cacheKey = cleaned.toLowerCase();
  if (suggestionCache.has(cacheKey)) {
    return suggestionCache.get(cacheKey)!;
  }

  try {
    const q = `${cleaned}, Tamil Nadu, India`;
    const url = `${NOMINATIM_BASE_URL}/search?format=json&limit=5&addressdetails=0&countrycodes=in&viewbox=78.7,13.55,80.45,12.4&bounded=0&q=${encodeURIComponent(
      q
    )}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    const suggestions: LocationSuggestion[] = data.map((hit: any, idx: number) => {
      const point: GeoPoint = { lat: Number(hit.lat), lng: Number(hit.lon) };
      const parts = String(hit.display_name || cleaned)
        .split(',')
        .map((s) => s.trim());
      return {
        placeId: String(hit.place_id || idx),
        label: hit.display_name || cleaned,
        shortName: parts.slice(0, 2).join(', '),
        point,
        withinPilotCoverage: isWithinPilotCoverage(point),
      };
    });

    suggestionCache.set(cacheKey, suggestions);
    return suggestions;
  } catch {
    return [];
  }
}

export interface GeocodeResult {
  ok: boolean;
  point: GeoPoint | null;
  displayName: string;
  withinPilotCoverage?: boolean;
  error?: string;
}

/**
 * Geocodes any user-entered Tamil Nadu location string via OSM Nominatim (cached).
 */
export async function geocodeLocation(
  rawQuery: string,
  districtHint?: SupportedDistrict
): Promise<GeocodeResult> {
  const cleaned = rawQuery.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return { ok: false, point: null, displayName: '', error: 'Location text is empty.' };
  }

  const cacheKey = `${cleaned.toLowerCase()}|${(districtHint || '').toLowerCase()}`;
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey)!;
  }

  const queriesToTry = [
    `${cleaned}, Tamil Nadu, India`,
    ...(districtHint ? [`${cleaned}, ${districtHint}, Tamil Nadu, India`] : []),
    `${cleaned.split(',')[0].split(' ').slice(0, 3).join(' ')}, Tamil Nadu, India`,
  ];

  for (const q of queriesToTry) {
    try {
      const url = `${NOMINATIM_BASE_URL}/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        const fail: GeocodeResult = {
          ok: false,
          point: null,
          displayName: '',
          error: `Nominatim HTTP ${res.status}`,
        };
        return fail;
      }
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const hit = data[0];
        const point: GeoPoint = { lat: Number(hit.lat), lng: Number(hit.lon) };
        const result: GeocodeResult = {
          ok: true,
          point,
          displayName: hit.display_name || q,
          withinPilotCoverage: isWithinPilotCoverage(point),
        };
        geocodeCache.set(cacheKey, result);
        return result;
      }
    } catch (err) {
      return {
        ok: false,
        point: null,
        displayName: '',
        error: err instanceof Error ? err.message : 'Geocoding network error',
      };
    }
  }

  return {
    ok: false,
    point: null,
    displayName: '',
    error: `No OpenStreetMap coordinates found for "${rawQuery}" in Tamil Nadu.`,
  };
}

export interface LiveRouteFetchResult {
  routes: SafetyRouteOption[] | null;
  statusMessage: string;
  endpoint: string;
  source: 'LIVE_OSRM' | 'ERROR';
}

/**
 * Queries the active OSRM endpoint for real alternative routes.
 */
export async function fetchOsrmRoutes(
  district: SupportedDistrict,
  sourceName: string,
  destinationName: string,
  from: GeoPoint,
  to: GeoPoint
): Promise<LiveRouteFetchResult> {
  try {
    const url = `${OSRM_BASE_URL}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?alternatives=true&steps=true&geometries=geojson&overview=full`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) {
      throw new Error(`OSRM responded with HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json.code && json.code !== 'Ok') {
      throw new Error(`OSRM error code: ${json.code}`);
    }
    if (!Array.isArray(json.routes) || json.routes.length === 0) {
      throw new Error('No routes returned by OSRM for these coordinates.');
    }

    const mapped: SafetyRouteOption[] = json.routes.map(
      (r: any, idx: number): SafetyRouteOption => {
        const coords: [number, number][] = (r.geometry?.coordinates || []).map(
          ([lng, lat]: [number, number]) => [lat, lng]
        );
        const legSteps: any[] = r.legs?.[0]?.steps || [];
        const roads = Array.from(
          new Set(
            legSteps
              .map((s) => s.name)
              .filter((n: string) => typeof n === 'string' && n.trim().length > 0)
          )
        ) as string[];

        const segments = legSteps.map((s, sIdx) => ({
          id: `OSRM-${idx}-S${sIdx + 1}`,
          name: s.name || `Unnamed Road Segment ${sIdx + 1}`,
          area: 'Not Available',
          distanceKm: Number(((s.distance || 0) / 1000).toFixed(2)),
          riskLevel: 'Low' as const,
          hotspotProximity: 'Not Available (Authentic crime API not connected)',
          streetlightCoverage: 'Moderate' as const,
          cctvCount: 0,
          nearestPoliceName: 'Not Available',
          nearestPoliceDistanceM: null,
          nearestEmergencyName: 'Not Available',
          nearestEmergencyDistanceM: null,
          dayAdvisory: 'Live road geometry from OSRM. Safety score paused pending authentic crime data.',
          nightAdvisory: 'Live road geometry from OSRM. Verify street lighting & open facilities.',
          dataSource: 'LIVE OSRM',
          notes: s.maneuver?.type
            ? `Maneuver: ${s.maneuver.type}${s.maneuver.modifier ? ' ' + s.maneuver.modifier : ''}`
            : 'OSRM route step',
          center: s.maneuver?.location
            ? { lat: s.maneuver.location[1], lng: s.maneuver.location[0] }
            : undefined,
        }));

        const directions = legSteps.map((s, dIdx) => {
          const action = s.maneuver?.type
            ? s.maneuver.type.charAt(0).toUpperCase() + s.maneuver.type.slice(1)
            : 'Continue';
          const mod = s.maneuver?.modifier ? ` ${s.maneuver.modifier}` : '';
          const roadLabel = s.name ? ` onto ${s.name}` : '';
          return {
            step: dIdx + 1,
            instruction: `${action}${mod}${roadLabel}`,
            road: s.name || 'Unnamed road',
            distanceKm: Number(((s.distance || 0) / 1000).toFixed(2)),
          };
        });

        const roadDistance = new Map<string, number>();
        for (const s of legSteps) {
          if (typeof s.name === 'string' && s.name.trim().length > 0) {
            roadDistance.set(s.name, (roadDistance.get(s.name) || 0) + (s.distance || 0));
          }
        }
        const primaryRoad = Array.from(roadDistance.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];

        return {
          id: `OSRM-R${idx + 1}`,
          district,
          label: `Route ${idx + 1}${primaryRoad ? ` · via ${primaryRoad}` : ''}`,
          routeType:
            idx === 0 ? 'Primary Arterial' : idx === 1 ? 'Shortest Alternative' : 'Safest Balanced',
          sourceName,
          destinationName,
          distanceKm: Number(((r.distance || 0) / 1000).toFixed(2)),
          durationMin: Math.max(1, Math.round((r.duration || 0) / 60)),
          majorRoads: roads.length > 0 ? roads : ['Not Available'],
          neighborhoods: ['Not Available'],
          coordinates: coords,
          segments,
          directions,
          nearbyCrimeIds: [],
          nearbyCrimeCount: 0,
          crimeFrequencyNote: 'Not Available — live crime database not yet connected.',
          hotspotProximityNote: 'Not Available — DBSCAN hotspot service pending backend.',
          timePatternNote: 'Not Available — historical time series pending backend.',
          dayTravelNotes: 'Actual route distance, duration, and road geometry retrieved live from OSRM.',
          nightTravelNotes:
            'Actual route geometry from OSRM. Final safety score unavailable without authentic crime data.',
          dataSourceLabel: 'LIVE OSRM ROUTING',
          isLiveOsrm: true,
          infrastructureSummary: {
            policeStations: [],
            hospitals: [],
            cctvCount: 0,
            streetlightDensity: 0,
            pharmacies: 0,
            shopsRestaurants: 0,
            transitStops: 0,
            publicFacilities: 0,
          },
        };
      }
    );

    return {
      routes: mapped,
      source: 'LIVE_OSRM',
      endpoint: OSRM_BASE_URL,
      statusMessage: `OSRM succeeded: retrieved ${mapped.length} live route(s) from ${OSRM_BASE_URL}.`,
    };
  } catch (err) {
    return {
      routes: null,
      source: 'ERROR',
      endpoint: OSRM_BASE_URL,
      statusMessage: `OSRM failed (${err instanceof Error ? err.message : 'network error'}).`,
    };
  }
}

export interface LiveOverpassResult {
  points: InfrastructurePoint[] | null;
  statusMessage: string;
  endpoint: string;
  source: 'LIVE_OVERPASS' | 'ERROR';
  segmentsQueried?: number;
  segmentsSucceeded?: number;
  segmentsFailed?: number;
}

/**
 * Queries the active OpenStreetMap Overpass API endpoint around a single point (cached).
 */
export async function fetchOverpassInfrastructure(
  district: SupportedDistrict,
  center: GeoPoint,
  radiusMeters = 2000
): Promise<LiveOverpassResult> {
  const cacheKey = `${center.lat.toFixed(3)},${center.lng.toFixed(3)},${radiusMeters}`;
  if (overpassSegmentCache.has(cacheKey)) {
    const cached = overpassSegmentCache.get(cacheKey)!;
    if (cached.ok) {
      return {
        points: cached.points,
        source: 'LIVE_OVERPASS',
        endpoint: OVERPASS_PROXY_URL,
        statusMessage: `NextGIS Overpass (cached): ${cached.points.length} OpenStreetMap node(s).`,
      };
    }
  }

  const query = `
    [out:json][timeout:18];
    nwr["amenity"="police"](around:${radiusMeters},${center.lat},${center.lng});out center body 15;
    nwr["amenity"="hospital"](around:${radiusMeters},${center.lat},${center.lng});out center body 18;
    nwr["amenity"="clinic"](around:${radiusMeters},${center.lat},${center.lng});out center body 12;
    nwr["amenity"="pharmacy"](around:${radiusMeters},${center.lat},${center.lng});out center body 15;
    nwr["amenity"~"fire_station|ambulance_station|fuel"](around:${radiusMeters},${center.lat},${center.lng});out center body 10;
    nwr["man_made"="surveillance"](around:${radiusMeters},${center.lat},${center.lng});out center body 12;
    node["highway"="street_lamp"](around:${radiusMeters},${center.lat},${center.lng});out body 15;
    nwr["highway"="bus_stop"](around:${radiusMeters},${center.lat},${center.lng});out center body 15;
    nwr["railway"~"station|halt|subway_entrance"](around:${radiusMeters},${center.lat},${center.lng});out center body 10;
    nwr["public_transport"="station"](around:${radiusMeters},${center.lat},${center.lng});out center body 8;
    nwr["amenity"="restaurant"](around:${radiusMeters},${center.lat},${center.lng});out center body 12;
    nwr["shop"](around:${radiusMeters},${center.lat},${center.lng});out center body 15;
  `;

  try {
    const res = await fetch(OVERPASS_PROXY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(22000),
    });

    const contentType = res.headers.get('content-type') || '';
    const rawText = await res.text();
    let json: any = null;
    if (contentType.toLowerCase().includes('json')) {
      try {
        json = JSON.parse(rawText);
      } catch {
        json = null;
      }
    }

    if (res.status === 429) {
      const retryAfter = res.headers.get('retry-after');
      const proxyMsg = json?.error ? String(json.error) : null;
      throw new Error(
        proxyMsg ||
          `NextGIS Overpass HTTP 429 (rate limited). Please wait${retryAfter ? ` ${retryAfter}s` : ''} and retry.`
      );
    }
    if (!res.ok) {
      const proxyMsg = json?.error ? String(json.error) : null;
      throw new Error(
        proxyMsg || `NextGIS Overpass proxy HTTP ${res.status} (${res.statusText || 'request failed'})`
      );
    }

    if (!contentType.toLowerCase().includes('json')) {
      throw new Error(
        `Unexpected response content-type "${contentType || 'unknown'}" (expected application/json).`
      );
    }

    if (!json) {
      throw new Error('NextGIS Overpass returned invalid JSON payload.');
    }

    if (json.error) {
      throw new Error(String(json.error).slice(0, 180));
    }
    if (!Array.isArray(json.elements)) {
      throw new Error('Overpass JSON response missing elements array.');
    }
    if (json.remark && json.elements.length === 0) {
      throw new Error(String(json.remark).slice(0, 180));
    }

    const seenIds = new Set<string>();
    const elements: any[] = json.elements.filter((el: any) => {
      const key = `${el.type}:${el.id}`;
      if (seenIds.has(key)) return false;
      const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
      const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon;
      if (typeof lat !== 'number' || typeof lon !== 'number') return false;
      seenIds.add(key);
      return true;
    });

    const retrievedAt = new Date().toISOString();
    const extraTagKeys = [
      'healthcare',
      'emergency',
      'lit',
      'wheelchair',
      'surveillance:type',
      'surveillance:zone',
      'camera:type',
      'camera:direction',
      'brand',
      'cuisine',
      'network',
      'building',
      'capacity',
      'levels',
      'description',
    ];

    const points: InfrastructurePoint[] = elements.map((el, i) => {
      const tags: Record<string, string> = el.tags || {};
      const lat = typeof el.lat === 'number' ? el.lat : el.center.lat;
      const lon = typeof el.lon === 'number' ? el.lon : el.center.lon;

      let type: InfrastructureType = 'public_facility';
      let subcategory = tags.amenity || tags.shop || tags.railway || tags.public_transport || 'Public Facility';

      if (tags.amenity === 'police') {
        type = 'police_station';
        subcategory = 'Police Station';
      } else if (tags.amenity === 'hospital') {
        type = 'hospital';
        subcategory = 'Hospital';
      } else if (tags.amenity === 'clinic') {
        type = 'hospital';
        subcategory = 'Clinic';
      } else if (tags.amenity === 'pharmacy') {
        type = 'pharmacy';
        subcategory = 'Pharmacy';
      } else if (tags.man_made === 'surveillance') {
        type = 'cctv';
        subcategory = 'Surveillance-Tagged Object (Unverified)';
      } else if (tags.highway === 'street_lamp') {
        type = 'streetlight';
        subcategory = 'Mapped Streetlight';
      } else if (
        tags.highway === 'bus_stop' ||
        tags.railway === 'station' ||
        tags.railway === 'halt' ||
        tags.railway === 'subway_entrance' ||
        tags.public_transport === 'station'
      ) {
        type = 'transit_stop';
        subcategory = tags.railway
          ? `Rail / Metro (${tags.railway.replace('_', ' ')})`
          : tags.public_transport === 'station'
          ? 'Transit Station'
          : 'Bus Stop';
      } else if (tags.amenity === 'restaurant') {
        type = 'shop';
        subcategory = 'Restaurant';
      } else if (tags.shop) {
        type = 'shop';
        subcategory = `Shop (${tags.shop.replace(/_/g, ' ')})`;
      } else if (tags.amenity === 'fire_station' || tags.amenity === 'ambulance_station') {
        type = 'public_facility';
        subcategory = `Emergency (${tags.amenity.replace(/_/g, ' ')})`;
      } else if (tags.amenity === 'fuel') {
        type = 'public_facility';
        subcategory = 'Fuel Station';
      }

      const addressParts = [
        tags['addr:housenumber'],
        tags['addr:street'],
        tags['addr:suburb'],
        tags['addr:city'],
        tags['addr:postcode'],
      ].filter(Boolean);
      const address = tags['addr:full'] || (addressParts.length > 0 ? addressParts.join(', ') : undefined);
      const phone = tags.phone || tags['contact:phone'] || undefined;
      const openingHours = tags.opening_hours || undefined;
      const website = tags.website || tags['contact:website'] || undefined;
      const operator = tags.operator || undefined;
      const emergencyTag = tags.emergency || tags.healthcare || undefined;

      const extraTags: Record<string, string> = {};
      for (const k of extraTagKeys) {
        if (tags[k]) extraTags[k] = String(tags[k]);
      }

      const isSurveillance = type === 'cctv';
      const isLamp = type === 'streetlight';
      const baseName =
        tags.name ||
        tags.operator ||
        (isSurveillance
          ? 'Unnamed Surveillance-Tagged Object (OSM)'
          : isLamp
          ? 'Unnamed Mapped Street Lamp (OSM)'
          : `Unnamed ${subcategory} (OSM)`);

      const details = isSurveillance
        ? 'Mapped surveillance tag from OpenStreetMap — NOT confirmed operational CCTV.'
        : isLamp
        ? 'Mapped street lamp object from OpenStreetMap — working status not independently verified.'
        : `${subcategory} · OpenStreetMap (${el.type} #${el.id}) · Mapped – Not Independently Verified`;

      return {
        id: `OSM-${el.type}-${el.id || i}`,
        district,
        type,
        name: baseName,
        area: tags['addr:suburb'] || tags['addr:city'] || tags['addr:district'] || 'Data Not Provided',
        location: { lat, lng: lon },
        verified: false,
        details,
        lastUpdated: retrievedAt.slice(0, 10),
        osmType: el.type === 'way' || el.type === 'relation' ? el.type : 'node',
        osmId: typeof el.id === 'number' ? el.id : undefined,
        subcategory,
        address,
        phone,
        openingHours,
        website,
        operator,
        emergencyTag,
        extraTags: Object.keys(extraTags).length > 0 ? extraTags : undefined,
        dataSource: 'OpenStreetMap via NextGIS Overpass',
        retrievedAt,
        verificationStatus: 'Mapped – Not Independently Verified',
      };
    });

    overpassSegmentCache.set(cacheKey, { ok: true, points });

    return {
      points,
      source: 'LIVE_OVERPASS',
      endpoint: OVERPASS_PROXY_URL,
      statusMessage: `NextGIS Overpass succeeded: retrieved ${points.length} OpenStreetMap object(s) (nodes/ways/relations) via secure proxy.`,
    };
  } catch (err) {
    let reason = 'network error';
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      reason = 'request timed out after 22s';
    } else if (err instanceof TypeError) {
      reason = 'network error reaching /api/overpass proxy';
    } else if (err instanceof Error) {
      reason = err.message;
    }
    return {
      points: null,
      source: 'ERROR',
      endpoint: OVERPASS_PROXY_URL,
      statusMessage: `NextGIS Overpass failed: ${reason}`,
    };
  }
}

/**
 * Splits a full OSRM route into multiple geographical segments and queries Overpass
 * along the entire corridor, deduplicating all returned OSM nodes.
 */
export async function fetchOverpassAlongRoute(
  district: SupportedDistrict,
  routeCoords: [number, number][],
  distanceKm: number
): Promise<LiveOverpassResult> {
  const samplePoints = sampleRouteCorridorPoints(routeCoords, distanceKm);
  const radiusM = distanceKm > 25 ? 2500 : 1800;

  if (samplePoints.length === 0) {
    return {
      points: null,
      source: 'ERROR',
      endpoint: OVERPASS_PROXY_URL,
      statusMessage: 'NextGIS Overpass skipped: route has no coordinates.',
      segmentsQueried: 0,
      segmentsSucceeded: 0,
      segmentsFailed: 0,
    };
  }

  const dedup = new Map<string, InfrastructurePoint>();
  let succeeded = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const pt of samplePoints) {
    const res = await fetchOverpassInfrastructure(district, pt, radiusM);
    if (res.source === 'LIVE_OVERPASS' && res.points) {
      succeeded += 1;
      for (const p of res.points) {
        if (!dedup.has(p.id)) dedup.set(p.id, p);
      }
    } else {
      failed += 1;
      errors.push(res.statusMessage);
    }
  }

  const allPoints = Array.from(dedup.values());
  if (succeeded === 0) {
    return {
      points: null,
      source: 'ERROR',
      endpoint: OVERPASS_PROXY_URL,
      statusMessage: `NextGIS Overpass failed across all ${samplePoints.length} corridor segment(s): ${errors[0] || 'unknown error'}`,
      segmentsQueried: samplePoints.length,
      segmentsSucceeded: 0,
      segmentsFailed: failed,
    };
  }

  return {
    points: allPoints,
    source: 'LIVE_OVERPASS',
    endpoint: OVERPASS_PROXY_URL,
    segmentsQueried: samplePoints.length,
    segmentsSucceeded: succeeded,
    segmentsFailed: failed,
    statusMessage: `NextGIS Overpass succeeded on ${succeeded}/${samplePoints.length} route segment(s): ${allPoints.length} unique OSM node(s) retrieved.`,
  };
}

/**
 * Enriches live OSRM routes with actual Haversine distances to live Overpass points.
 */
export function attachLiveOverpassToRoutes(
  routes: SafetyRouteOption[],
  osmPoints: InfrastructurePoint[]
): SafetyRouteOption[] {
  const policePts = osmPoints.filter((p) => p.type === 'police_station');
  const hospitalPts = osmPoints.filter((p) => p.type === 'hospital');
  const pharmacyPts = osmPoints.filter((p) => p.type === 'pharmacy');
  const cctvPts = osmPoints.filter((p) => p.type === 'cctv');
  const lampPts = osmPoints.filter((p) => p.type === 'streetlight');
  const shopPts = osmPoints.filter((p) => p.type === 'shop');
  const transitPts = osmPoints.filter((p) => p.type === 'transit_stop');

  return routes.map((route) => {
    const nearestPoliceAll = policePts
      .map((p) => ({
        name: p.name,
        distanceM: distanceToRouteM(p.location, route.coordinates) ?? 0,
      }))
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 4);

    const nearestHospAll = hospitalPts
      .map((p) => ({
        name: p.name,
        distanceM: distanceToRouteM(p.location, route.coordinates) ?? 0,
      }))
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 4);

    const enrichedSegments = route.segments.map((seg) => {
      if (!seg.center) return seg;
      const np = findNearestPoint(seg.center, policePts);
      const nh = findNearestPoint(seg.center, hospitalPts);
      return {
        ...seg,
        nearestPoliceName: np ? np.name : 'Not Available',
        nearestPoliceDistanceM: np ? np.distanceM : null,
        nearestEmergencyName: nh ? nh.name : 'Not Available',
        nearestEmergencyDistanceM: nh ? nh.distanceM : null,
      };
    });

    return {
      ...route,
      segments: enrichedSegments,
      infrastructureSummary: {
        policeStations: nearestPoliceAll,
        hospitals: nearestHospAll,
        cctvCount: cctvPts.length,
        streetlightDensity: lampPts.length,
        pharmacies: pharmacyPts.length,
        shopsRestaurants: shopPts.length,
        transitStops: transitPts.length,
        publicFacilities: osmPoints.filter((p) => p.type === 'public_facility').length,
      },
    };
  });
}

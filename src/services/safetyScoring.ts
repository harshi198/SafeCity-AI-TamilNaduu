import { OFFICIAL_CRIME_STATISTICS } from '../data/crimeDatabaseSeed';
import {
  InfrastructurePoint,
  SafetyRouteOption,
  ScoreBreakdown,
  ScoreConfidenceLevel,
  ScoreFactorDetail,
  SupportedDistrict,
  TravelMode,
} from '../types/safecity';

export const DAY_WEIGHTS = {
  crime: 0.4,
  publicInfra: 0.2,
  emergencyAccess: 0.15,
  cctv: 0.15,
  lighting: 0.1,
} as const;

export const NIGHT_WEIGHTS = {
  crime: 0.4,
  lighting: 0.2,
  nightOpenFacilities: 0.1,
  emergencyAccess: 0.15,
  cctv: 0.15,
} as const;

const DISTRICT_TO_UNIT_ID: Record<SupportedDistrict, string> = {
  Chennai: 'chennai',
  Chengalpattu: 'chengalpattu',
  Tiruvallur: 'thiruvallur',
  Kanchipuram: 'kanchipuram',
  Vellore: 'vellore',
};

function isConfirmedOpenAtNight(openingHours?: string): boolean {
  if (!openingHours) return false;
  const h = openingHours.trim().toLowerCase();
  if (h === '24/7' || h.includes('24 hours')) return true;
  // Detect explicit late-night closing times like 22:00, 23:00, 23:30, 00:00, 01:00–05:00
  const rangeMatch = h.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  if (rangeMatch) {
    const startHr = Number(rangeMatch[1]);
    const endHr = Number(rangeMatch[3]);
    if (endHr >= 22 || endHr < startHr || (startHr <= 6 && endHr >= 22)) {
      return true;
    }
  }
  return false;
}

function isVerifiedPoint(pt: InfrastructurePoint): boolean {
  return (
    pt.verified === true &&
    (pt.verificationStatus === 'Verified – Official Source' ||
      pt.verificationStatus === 'Verified – Manually Confirmed')
  );
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function minDistanceToRouteM(route: SafetyRouteOption, pt: InfrastructurePoint): number {
  if (!route.coordinates || route.coordinates.length === 0) return Infinity;
  // Sample coordinates for fast distance evaluation on long routes
  const step = Math.max(1, Math.floor(route.coordinates.length / 80));
  let minD = Infinity;
  for (let i = 0; i < route.coordinates.length; i += step) {
    const [lat, lng] = route.coordinates[i];
    const d = haversineMeters(lat, lng, pt.location.lat, pt.location.lng);
    if (d < minD) minD = d;
  }
  return Math.round(minD);
}

function getOfficialDistrictCrimeRisk(district: SupportedDistrict): {
  score: number | null;
  rate: number | null;
  unitName: string;
  tableRef: string;
} {
  const unitId = DISTRICT_TO_UNIT_ID[district];
  const stat = OFFICIAL_CRIME_STATISTICS.find(
    (s) => s.reportingUnitId === unitId && s.categoryId === 'women-total' && s.year === 2023
  );
  if (!stat || stat.crimeRate === null) {
    return { score: null, rate: null, unitName: district, tableRef: 'SCRB 2023' };
  }
  // Normalize 2023 Crime against Women rate (per lakh women population) across TN pilot range (0–40/L -> 100–25)
  const rate = stat.crimeRate;
  const score = Math.max(20, Math.min(95, Math.round(100 - rate * 2.2)));
  return {
    score,
    rate,
    unitName: district,
    tableRef: `${stat.reportName} (${stat.tableNumber})`,
  };
}

export interface ScoreOptions {
  liveInfraPoints?: InfrastructurePoint[] | null;
  district?: SupportedDistrict;
}

/**
 * Transparent Weighted Day & Night Safety Scoring Algorithm (Rule-based — NOT a trained ML model).
 * Never treats missing data as safe and never awards positive points to unverified CCTV/streetlights.
 */
export function calculateRouteSafetyScore(
  route: SafetyRouteOption,
  mode: TravelMode,
  options?: ScoreOptions
): ScoreBreakdown {
  const livePoints = options?.liveInfraPoints ?? null;
  const district = options?.district ?? route.district;
  const isLiveMode = Boolean(route.isLiveOsrm) || (livePoints !== null && livePoints.length >= 0);

  // 1. Historical Crime Risk (40% Day & 40% Night)
  const officialRisk = getOfficialDistrictCrimeRisk(district);
  let crimeFactor: ScoreFactorDetail;
  if (officialRisk.score !== null) {
    crimeFactor = {
      key: 'crime',
      label: 'Historical Crime Risk',
      weight: mode === 'day' ? DAY_WEIGHTS.crime : NIGHT_WEIGHTS.crime,
      score: officialRisk.score,
      contribution: Number((officialRisk.score * 0.4).toFixed(1)),
      available: true,
      dataSource: 'Official District-Level Baseline (SCRB 2023)',
      statusNote: `${officialRisk.unitName} 2023 Crime against Women rate: ${officialRisk.rate}/lakh (${officialRisk.tableRef}). District-level aggregate only — NOT street-level incident coordinates.`,
    };
  } else {
    crimeFactor = {
      key: 'crime',
      label: 'Historical Crime Risk',
      weight: 0.4,
      score: null,
      contribution: null,
      available: false,
      dataSource: 'Data Not Available',
      statusNote: 'No verified historical crime baseline available for this reporting unit.',
    };
  }

  // Filter nearby live OSM points within 800m of this route (when live Overpass data exists)
  const hasLiveInfra = livePoints !== null && livePoints.length > 0;
  const nearbyLive = hasLiveInfra
    ? livePoints
        .map((pt) => ({ pt, distM: minDistanceToRouteM(route, pt) }))
        .filter((item) => item.distM <= 800)
    : [];

  // 2. Police Station & Hospital Accessibility (15% Day & 15% Night)
  const policeDists = hasLiveInfra
    ? nearbyLive.filter((x) => x.pt.type === 'police_station').map((x) => x.distM)
    : route.infrastructureSummary.policeStations.map((p) => p.distanceM);
  const hospitalDists = hasLiveInfra
    ? nearbyLive.filter((x) => x.pt.type === 'hospital').map((x) => x.distM)
    : route.infrastructureSummary.hospitals.map((h) => h.distanceM);

  const nearestPoliceM = policeDists.length > 0 ? Math.min(...policeDists) : null;
  const nearestHospitalM = hospitalDists.length > 0 ? Math.min(...hospitalDists) : null;

  let emergencyScore: number | null = null;
  let emergencyNote = 'No police station or hospital mapped within 800m of this route.';
  if (nearestPoliceM !== null || nearestHospitalM !== null) {
    const pScore =
      nearestPoliceM !== null ? Math.max(15, Math.min(100, Math.round(100 - (nearestPoliceM / 1200) * 80))) : 0;
    const hScore =
      nearestHospitalM !== null ? Math.max(15, Math.min(100, Math.round(100 - (nearestHospitalM / 1200) * 80))) : 0;
    if (nearestPoliceM !== null && nearestHospitalM !== null) {
      emergencyScore = Math.round(pScore * 0.55 + hScore * 0.45);
      emergencyNote = `Nearest police ~${nearestPoliceM}m · Nearest hospital ~${nearestHospitalM}m (${hasLiveInfra ? 'OSM live, unverified' : 'route summary'}).`;
    } else if (nearestPoliceM !== null) {
      emergencyScore = Math.round(pScore * 0.7);
      emergencyNote = `Nearest police ~${nearestPoliceM}m; no hospital mapped within 800m.`;
    } else {
      emergencyScore = Math.round(hScore * 0.7);
      emergencyNote = `Nearest hospital ~${nearestHospitalM}m; no police station mapped within 800m.`;
    }
  }

  const emergencyFactor: ScoreFactorDetail = {
    key: 'emergencyAccess',
    label: 'Police & Hospital Accessibility',
    weight: 0.15,
    score: emergencyScore,
    contribution: emergencyScore !== null ? Number((emergencyScore * 0.15).toFixed(1)) : null,
    available: emergencyScore !== null,
    dataSource: hasLiveInfra ? 'Live OSM / Overpass (Mapped – Not Verified)' : isLiveMode ? 'Unavailable' : 'DEMO / Sample',
    statusNote: emergencyNote,
  };

  // 3. Verified CCTV Coverage (15% Day & 15% Night) — NEVER score unverified CCTV tags!
  const verifiedCctvCount = hasLiveInfra
    ? nearbyLive.filter((x) => x.pt.type === 'cctv' && isVerifiedPoint(x.pt)).length
    : 0;
  const unverifiedCctvCount = hasLiveInfra
    ? nearbyLive.filter((x) => x.pt.type === 'cctv' && !isVerifiedPoint(x.pt)).length
    : route.infrastructureSummary.cctvCount;

  const cctvFactor: ScoreFactorDetail =
    verifiedCctvCount > 0
      ? {
          key: 'cctv',
          label: 'Verified CCTV Coverage',
          weight: 0.15,
          score: Math.min(100, Math.round((verifiedCctvCount / 12) * 100)),
          contribution: Number((Math.min(100, Math.round((verifiedCctvCount / 12) * 100)) * 0.15).toFixed(1)),
          available: true,
          dataSource: 'Verified Official/Manual CCTV Registry',
          statusNote: `${verifiedCctvCount} verified camera(s) along route.`,
        }
      : {
          key: 'cctv',
          label: 'Verified CCTV Coverage',
          weight: 0.15,
          score: null,
          contribution: null,
          available: false,
          dataSource: unverifiedCctvCount > 0 ? 'Unverified Tags Excluded' : 'Data Not Provided',
          statusNote:
            unverifiedCctvCount > 0
              ? `${unverifiedCctvCount} unverified CCTV/surveillance tag(s) found. Excluded so unverified cameras never inflate safety scores.`
              : 'No verified CCTV cameras available for this route.',
        };

  // 4. Streetlight Availability (10% Day / 20% Night) — NEVER score unverified streetlights!
  const lightingWeight = mode === 'day' ? DAY_WEIGHTS.lighting : NIGHT_WEIGHTS.lighting;
  const verifiedLightsCount = hasLiveInfra
    ? nearbyLive.filter((x) => x.pt.type === 'streetlight' && isVerifiedPoint(x.pt)).length
    : 0;
  const unverifiedLightsCount = hasLiveInfra
    ? nearbyLive.filter((x) => x.pt.type === 'streetlight' && !isVerifiedPoint(x.pt)).length
    : 0;

  const lightingFactor: ScoreFactorDetail =
    verifiedLightsCount > 0
      ? {
          key: 'lighting',
          label: mode === 'night' ? 'Verified Streetlight Availability' : 'Streetlight Availability',
          weight: lightingWeight,
          score: Math.min(100, Math.round((verifiedLightsCount / 25) * 100)),
          contribution: Number((Math.min(100, Math.round((verifiedLightsCount / 25) * 100)) * lightingWeight).toFixed(1)),
          available: true,
          dataSource: 'Verified Streetlight Data',
          statusNote: `${verifiedLightsCount} verified streetlight point(s) mapped along route.`,
        }
      : {
          key: 'lighting',
          label: mode === 'night' ? 'Verified Streetlight Availability' : 'Streetlight Availability',
          weight: lightingWeight,
          score: null,
          contribution: null,
          available: false,
          dataSource: unverifiedLightsCount > 0 ? 'Unverified Tags Excluded' : 'Data Not Provided',
          statusNote:
            unverifiedLightsCount > 0
              ? `${unverifiedLightsCount} unverified OSM street_lamp tag(s) excluded from positive scoring.`
              : 'No verified streetlight coverage data available for this corridor.',
        };

  // 5. Mode-specific activity factor
  let activityFactor: ScoreFactorDetail;
  if (mode === 'day') {
    // Nearby public facilities & active shops (20%)
    const publicPoints = hasLiveInfra
      ? nearbyLive.filter(
          (x) =>
            x.pt.type === 'shop' ||
            x.pt.type === 'pharmacy' ||
            x.pt.type === 'public_facility' ||
            x.pt.type === 'transit_stop'
        ).length
      : route.infrastructureSummary.pharmacies +
        route.infrastructureSummary.shopsRestaurants +
        route.infrastructureSummary.transitStops +
        route.infrastructureSummary.publicFacilities;

    const avail = hasLiveInfra ? publicPoints >= 0 : !isLiveMode;
    const score = avail ? Math.min(100, Math.round((publicPoints / 40) * 100)) : null;
    activityFactor = {
      key: 'publicInfra',
      label: 'Public Facilities & Active Shops',
      weight: DAY_WEIGHTS.publicInfra,
      score,
      contribution: score !== null ? Number((score * DAY_WEIGHTS.publicInfra).toFixed(1)) : null,
      available: avail,
      dataSource: hasLiveInfra ? 'Live OSM / Overpass (Mapped – Not Verified)' : isLiveMode ? 'Unavailable' : 'DEMO / Sample',
      statusNote: avail
        ? `${publicPoints} mapped shop(s), pharmacy/medical, transit, or public facility point(s) within 800m.`
        : 'Live public facility data not loaded.',
    };
  } else {
    // Nearby facilities confirmed open at night (10%) — strict openingHours check only!
    const confirmedNightOpen = hasLiveInfra
      ? nearbyLive.filter((x) => isConfirmedOpenAtNight(x.pt.openingHours)).length
      : 0;
    const taggedWithHours = hasLiveInfra
      ? nearbyLive.filter((x) => Boolean(x.pt.openingHours)).length
      : 0;

    activityFactor =
      confirmedNightOpen > 0
        ? {
            key: 'nightOpenFacilities',
            label: 'Facilities Confirmed Open at Night',
            weight: NIGHT_WEIGHTS.nightOpenFacilities,
            score: Math.min(100, Math.round((confirmedNightOpen / 8) * 100)),
            contribution: Number((Math.min(100, Math.round((confirmedNightOpen / 8) * 100)) * NIGHT_WEIGHTS.nightOpenFacilities).toFixed(1)),
            available: true,
            dataSource: 'Live OSM opening_hours Tags (Unverified)',
            statusNote: `${confirmedNightOpen} facility(s) tagged 24/7 or late-night open (out of ${taggedWithHours} with opening_hours).`,
          }
        : {
            key: 'nightOpenFacilities',
            label: 'Facilities Confirmed Open at Night',
            weight: NIGHT_WEIGHTS.nightOpenFacilities,
            score: null,
            contribution: null,
            available: false,
            dataSource: 'Opening Hours Not Provided',
            statusNote:
              taggedWithHours > 0
                ? `Checked ${taggedWithHours} facility opening_hours tag(s); none confirmed open after 22:00 / 24/7.`
                : 'No OSM opening_hours tags confirming night-open facilities were returned along this route.',
          };
  }

  const factors: ScoreFactorDetail[] =
    mode === 'day'
      ? [crimeFactor, activityFactor, emergencyFactor, cctvFactor, lightingFactor]
      : [crimeFactor, lightingFactor, activityFactor, emergencyFactor, cctvFactor];

  const availableWeight = factors.reduce((sum, f) => sum + (f.available ? f.weight : 0), 0);
  const dataCoveragePct = Math.round(availableWeight * 100);
  const rawWeightedPoints = Number(
    factors.reduce((sum, f) => sum + (f.contribution ?? 0), 0).toFixed(1)
  );

  // Normalize 0–100 strictly across available factors only when coverage > 0
  const totalScore =
    dataCoveragePct > 0 ? Math.max(0, Math.min(100, Math.round(rawWeightedPoints / availableWeight))) : null;

  const confidence: ScoreConfidenceLevel =
    dataCoveragePct >= 80
      ? 'High'
      : dataCoveragePct >= 50
      ? 'Moderate'
      : dataCoveragePct >= 20
      ? 'Limited'
      : 'Unavailable';

  const label: ScoreBreakdown['label'] =
    totalScore === null || confidence === 'Unavailable'
      ? 'Unavailable'
      : confidence === 'Limited'
      ? 'Limited Data'
      : totalScore >= 76
      ? 'Higher Estimated Safety'
      : totalScore >= 58
      ? 'Moderate Estimated Safety'
      : 'Exercise Extra Caution';

  const explanation: string[] = [
    `${mode === 'day' ? 'Day' : 'Night'} score uses ${dataCoveragePct}% data coverage (${confidence} confidence). Unavailable or unverified factors are shown as N/A and never scored as safe.`,
    ...factors.map((f) =>
      f.available
        ? `${f.label} (${Math.round(f.weight * 100)}%): ${f.score}/100 → +${f.contribution} pts [${f.dataSource}]`
        : `${f.label} (${Math.round(f.weight * 100)}%): N/A — ${f.statusNote}`
    ),
  ];

  return {
    totalScore,
    rawWeightedPoints,
    dataCoveragePct,
    confidence,
    label,
    mode,
    factors,
    crimeComponent: crimeFactor.score ?? 0,
    cctvComponent: cctvFactor.score ?? 0,
    lightingComponent: lightingFactor.score ?? 0,
    policeComponent: nearestPoliceM !== null ? Math.max(15, Math.min(100, Math.round(100 - (nearestPoliceM / 1200) * 80))) : 0,
    hospitalComponent: nearestHospitalM !== null ? Math.max(15, Math.min(100, Math.round(100 - (nearestHospitalM / 1200) * 80))) : 0,
    publicInfraComponent: activityFactor.score ?? 0,
    weightsUsed: mode === 'day' ? { ...DAY_WEIGHTS } : { ...NIGHT_WEIGHTS },
    explanation,
  };
}

export function compareRoutesExplanation(
  best: SafetyRouteOption,
  bestScore: ScoreBreakdown,
  other: SafetyRouteOption,
  otherScore: ScoreBreakdown
): string {
  if (bestScore.totalScore === null || otherScore.totalScore === null) {
    return 'Safety score comparison is limited because essential verified data is unavailable for one or more routes.';
  }
  const diff = bestScore.totalScore - otherScore.totalScore;
  if (diff === 0) {
    return `${best.label} and ${other.label} currently score identically (${bestScore.totalScore}/100, ${bestScore.dataCoveragePct}% data coverage) across available factors.`;
  }
  const reasons: string[] = [];
  bestScore.factors.forEach((f) => {
    const o = otherScore.factors.find((x) => x.key === f.key);
    if (f.available && o?.available && f.score !== null && o.score !== null && f.score > o.score + 5) {
      reasons.push(`higher ${f.label.toLowerCase()} (${f.score} vs ${o.score})`);
    }
  });
  const reasonText =
    reasons.length > 0 ? reasons.join(', ') : 'higher combined score across available verified factors';

  return `${best.label} scores ${diff} points higher (${bestScore.totalScore} vs ${otherScore.totalScore}, ${bestScore.confidence} confidence at ${bestScore.dataCoveragePct}% coverage) due to ${reasonText}.`;
}

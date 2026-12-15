export type SupportedDistrict =
  | 'Chennai'
  | 'Chengalpattu'
  | 'Tiruvallur'
  | 'Kanchipuram'
  | 'Vellore';

export type UserRole = 'citizen' | 'police';

export type RiskLevel = 'Low' | 'Medium' | 'High';

export type TravelMode = 'day' | 'night';

export type CrimeCategory =
  | 'Harassment & Stalking'
  | 'Chain Snatching'
  | 'Theft & Robbery'
  | 'Traffic / Hit & Run'
  | 'Trespassing'
  | 'Public Nuisance';

export type ReportStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned to Station'
  | 'Resolved'
  | 'Rejected';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface DistrictInfo {
  id: SupportedDistrict;
  name: string;
  tamilName: string;
  headquarters: string;
  center: GeoPoint;
  defaultZoom: number;
  pilotZones: string[];
  populationNote: string;
  emergencyStation: string;
  controlRoomPhone: string;
  sampleCoverageNote: string;
  lastUpdated: string;
}

export interface CrimeRecord {
  id: string;
  district: SupportedDistrict;
  area: string;
  category: CrimeCategory;
  date: string; // YYYY-MM-DD
  timeWindow: 'Morning (06–12)' | 'Afternoon (12–17)' | 'Evening (17–21)' | 'Night (21–06)';
  location: GeoPoint;
  riskLevel: RiskLevel;
  status: 'Verified (Sample)' | 'Investigating (Sample)' | 'Closed (Sample)';
  description: string;
  source: string;
}

export interface CitizenReport {
  id: string;
  district: SupportedDistrict;
  area: string;
  category: CrimeCategory;
  incidentDate: string;
  incidentTime: string;
  locationText: string;
  description: string;
  optionalEvidenceNote?: string;
  reporterName: string;
  reporterContact: string;
  status: ReportStatus;
  assignedStation?: string;
  policeNotes?: string;
  submittedAt: string;
  updatedAt: string;
}

export type InfrastructureType =
  | 'police_station'
  | 'hospital'
  | 'cctv'
  | 'streetlight'
  | 'pharmacy'
  | 'shop'
  | 'public_facility'
  | 'transit_stop';

export type VerificationStatus =
  | 'Mapped – Not Independently Verified'
  | 'Verified – Official Source'
  | 'Verified – Manually Confirmed'
  | 'Data Not Provided'
  | 'Data Not Available'
  | 'Unavailable – API Error';

export interface InfrastructurePoint {
  id: string;
  district: SupportedDistrict;
  type: InfrastructureType;
  name: string;
  area: string;
  location: GeoPoint;
  verified: boolean;
  details: string;
  lastUpdated: string;
  osmType?: 'node' | 'way' | 'relation';
  osmId?: number;
  subcategory?: string;
  address?: string;
  phone?: string;
  openingHours?: string;
  website?: string;
  operator?: string;
  emergencyTag?: string;
  extraTags?: Record<string, string>;
  dataSource?: string;
  retrievedAt?: string;
  verificationStatus?: VerificationStatus;
}

export interface RouteSegment {
  id: string;
  name: string;
  area: string;
  distanceKm: number;
  riskLevel: RiskLevel;
  hotspotProximity: string;
  streetlightCoverage: 'High' | 'Moderate' | 'Low';
  cctvCount: number;
  nearestPoliceName: string;
  nearestPoliceDistanceM: number | null;
  nearestEmergencyName: string;
  nearestEmergencyDistanceM: number | null;
  dayAdvisory: string;
  nightAdvisory: string;
  dataSource: string;
  notes: string;
  center?: GeoPoint;
}

export interface TurnInstruction {
  step: number;
  instruction: string;
  road: string;
  distanceKm: number;
}

export interface SafetyRouteOption {
  id: string;
  district: SupportedDistrict;
  label: string;
  routeType: 'Safest Balanced' | 'Primary Arterial' | 'Shortest Alternative';
  sourceName: string;
  destinationName: string;
  distanceKm: number;
  durationMin: number;
  majorRoads: string[];
  neighborhoods: string[];
  coordinates: [number, number][];
  segments: RouteSegment[];
  directions: TurnInstruction[];
  nearbyCrimeIds: string[];
  nearbyCrimeCount: number;
  crimeFrequencyNote: string;
  hotspotProximityNote: string;
  timePatternNote: string;
  dayTravelNotes?: string;
  nightTravelNotes?: string;
  dataSourceLabel?: string;
  isLiveOsrm?: boolean;
  infrastructureSummary: {
    policeStations: { name: string; distanceM: number }[];
    hospitals: { name: string; distanceM: number }[];
    cctvCount: number;
    streetlightDensity: number; // 0-100 index (sample)
    pharmacies: number;
    shopsRestaurants: number;
    transitStops: number;
    publicFacilities: number;
  };
}

export type ScoreConfidenceLevel = 'High' | 'Moderate' | 'Limited' | 'Unavailable';

export interface ScoreFactorDetail {
  key: 'crime' | 'publicInfra' | 'emergencyAccess' | 'cctv' | 'lighting' | 'nightOpenFacilities';
  label: string;
  weight: number; // 0..1
  score: number | null; // 0..100 or null when N/A
  contribution: number | null; // score * weight or null when N/A
  available: boolean;
  dataSource: string;
  statusNote: string;
}

export interface ScoreBreakdown {
  totalScore: number | null; // 0-100 normalized across available factors, or null if unavailable
  rawWeightedPoints: number; // sum of available contributions (0..dataCoveragePct)
  dataCoveragePct: number; // 0..100 sum of weights of available factors
  confidence: ScoreConfidenceLevel;
  label:
    | 'Higher Estimated Safety'
    | 'Moderate Estimated Safety'
    | 'Exercise Extra Caution'
    | 'Limited Data'
    | 'Unavailable';
  mode: TravelMode;
  factors: ScoreFactorDetail[];
  crimeComponent: number;
  cctvComponent: number;
  lightingComponent: number;
  policeComponent: number;
  hospitalComponent: number;
  publicInfraComponent: number;
  weightsUsed: Record<string, number>;
  explanation: string[];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  district: SupportedDistrict;
  phone: string;
  badgeNumber?: string;
  stationName?: string;
  emergencyContact?: string;
}

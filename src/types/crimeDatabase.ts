export type CrimeClassification = 'IPC' | 'SLL' | 'IPC+SLL';

export type ReportingUnitType = 'District' | 'Commissionerate';

export type CrimeDatabaseVerificationStatus =
  | 'Verified – Source Value Checked'
  | 'Pending – Requires Manual Review'
  | 'Missing – Not Reported'
  | 'Incorrect – Source Mismatch'
  | 'Verified – Official Source'
  | 'Verified – Manually Confirmed'
  | 'Corrected – Pending Review'
  | 'Imported – Unverified CSV';

export interface ReportingUnit {
  id: string;
  name: string;
  type: ReportingUnitType;
  pilotDistrictGroup: 'Chennai' | 'Chengalpattu' | 'Tiruvallur' | 'Kanchipuram' | 'Vellore';
  parentDistrictNote: string;
  populationLakhs2023: number | null;
  womenPopulationLakhs2023: number | null;
  areaSqKm: number | null;
  subDivisions: number | null;
  policeStations: number | null;
  awps: number | null;
  commencedYearNote: string;
  sourceId: string;
  compendiumPage: number;
}

export interface CrimeDatabaseCategory {
  id: string;
  name: string;
  classification: CrimeClassification;
  sectionOrAct: string;
  groupName:
    | 'Aggregate Crime Totals'
    | 'Crime against Women'
    | 'Crime against Children'
    | 'Cyber Crime'
    | 'Major IPC Heads';
  description: string;
}

export interface CrimeDataSource {
  id: string;
  reportName: string;
  organization: string;
  year: number;
  filePath: string;
  pageCount: number;
  tablesCovered: string[];
  verificationStatus: CrimeDatabaseVerificationStatus;
  notes: string;
}

export interface AnnualCrimeStatistic {
  id: string;
  reportingUnitId: string;
  categoryId: string;
  year: 2021 | 2022 | 2023;
  registeredCases: number | null;
  victims: number | null;
  populationLakhs: number | null;
  crimeRate: number | null;
  classification: CrimeClassification;
  sourceId: string;
  reportName: string;
  tableNumber: string;
  verificationStatus: CrimeDatabaseVerificationStatus;
  notes?: string;
  auditNote?: string;
  originalSourceRef?: string;
  lastEditedAt?: string;
  correctedBy?: string;
}

export interface CrimeDatabaseState {
  units: ReportingUnit[];
  categories: CrimeDatabaseCategory[];
  sources: CrimeDataSource[];
  statistics: AnnualCrimeStatistic[];
}

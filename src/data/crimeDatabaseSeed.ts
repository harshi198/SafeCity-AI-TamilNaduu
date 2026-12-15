import {
  AnnualCrimeStatistic,
  CrimeDatabaseCategory,
  CrimeDatabaseState,
  CrimeDatabaseVerificationStatus,
  CrimeDataSource,
  ReportingUnit,
} from '../types/crimeDatabase';

export const STATS_SOURCE_ID = 'src-tn-cr-stats-2023';
export const COMPENDIUM_SOURCE_ID = 'src-tn-cr-compendium-2023';

export const CRIME_DATA_SOURCES: CrimeDataSource[] = [
  {
    id: STATS_SOURCE_ID,
    reportName: 'Tamil Nadu Crime Review – 2023 Statistics',
    organization: 'State Crime Records Bureau (SCRB), Tamil Nadu Police',
    year: 2023,
    filePath: '/assets/aistudio/tn_cr_statistics_2023_a094d7a0.pdf',
    pageCount: 770,
    tablesCovered: [
      'Table 1.4 – Total IPC Crimes (2021–2023)',
      'Table 1.5 – Total SLL Crimes (2021–2023)',
      'Table 1.6 – Total IPC + SLL Crimes (2021–2023)',
      'Table 1.7 – Crime Heads under IPC (2023: Murder, Robbery, Theft, Burglary)',
      'Table 3.1 – Violent Crimes Total (2023)',
      'Table 7.1 – Crime against Women IPC + SLL (2021–2023)',
      'Table 7.2 – Crime against Women Breakdowns (2023)',
      'Table 8.1 – Crime against Children IPC + SLL (2021–2023)',
      'Table 16.1 – Cyber Crimes (2021–2023)',
    ],
    verificationStatus: 'Verified – Official Source',
    notes:
      'Official annual district/commissionerate-level statistics published by SCRB Tamil Nadu. Values marked N/C (Not Commenced) for Avadi and Tambaram in 2021 are stored strictly as null.',
  },
  {
    id: COMPENDIUM_SOURCE_ID,
    reportName: 'Tamil Nadu Crime Review – 2023 Compendium',
    organization: 'State Crime Records Bureau (SCRB), Tamil Nadu Police',
    year: 2023,
    filePath: '/assets/aistudio/tn_cr_compendium_2023_e4c54742.pdf',
    pageCount: 265,
    tablesCovered: [
      'District & Commissionerate Profiles (pp. 158, 172, 210, 226, 232, 244, 246)',
      'Population (2023, in Lakhs), Geographical Area, Sub-Divisions, Police Stations, AWPS counts',
    ],
    verificationStatus: 'Verified – Official Source',
    notes:
      'Official administrative and policing profile compendium for Tamil Nadu districts and police commissionerates. Preserves Chennai, Avadi, and Tambaram as distinct official reporting units.',
  },
];

export const REPORTING_UNITS: ReportingUnit[] = [
  {
    id: 'chennai',
    name: 'Chennai',
    type: 'Commissionerate',
    pilotDistrictGroup: 'Chennai',
    parentDistrictNote:
      'Separate Police Commissionerate (Greater Chennai Police). Do not merge with Avadi or Tambaram Commissionerates.',
    populationLakhs2023: 60.6,
    womenPopulationLakhs2023: 30.3,
    areaSqKm: 297.94,
    subDivisions: 39,
    policeStations: 102,
    awps: 37,
    commencedYearNote: 'Reporting in 2021, 2022, and 2023',
    sourceId: COMPENDIUM_SOURCE_ID,
    compendiumPage: 158,
  },
  {
    id: 'chengalpattu',
    name: 'Chengalpattu',
    type: 'District',
    pilotDistrictGroup: 'Chengalpattu',
    parentDistrictNote:
      'Official Police District. Preserved separately from Tambaram Commissionerate jurisdiction.',
    populationLakhs2023: 24.3,
    womenPopulationLakhs2023: 12.2,
    areaSqKm: 2667.88,
    subDivisions: 3,
    policeStations: 20,
    awps: 3,
    commencedYearNote: 'Reporting in 2021, 2022, and 2023',
    sourceId: COMPENDIUM_SOURCE_ID,
    compendiumPage: 172,
  },
  {
    id: 'thiruvallur',
    name: 'Thiruvallur',
    type: 'District',
    pilotDistrictGroup: 'Tiruvallur',
    parentDistrictNote:
      'Official Police District (spelled Thiruvallur in SCRB 2023 reports). Preserved separately from Avadi Commissionerate jurisdiction.',
    populationLakhs2023: 25.2,
    womenPopulationLakhs2023: 12.6,
    areaSqKm: 2932.48,
    subDivisions: 5,
    policeStations: 22,
    awps: 5,
    commencedYearNote: 'Reporting in 2021, 2022, and 2023',
    sourceId: COMPENDIUM_SOURCE_ID,
    compendiumPage: 210,
  },
  {
    id: 'kanchipuram',
    name: 'Kanchipuram',
    type: 'District',
    pilotDistrictGroup: 'Kanchipuram',
    parentDistrictNote:
      'Official Police District. Preserved separately from Tambaram and Avadi Commissionerates.',
    populationLakhs2023: 9.7,
    womenPopulationLakhs2023: 4.9,
    areaSqKm: 1405.39,
    subDivisions: 2,
    policeStations: 12,
    awps: 2,
    commencedYearNote: 'Reporting in 2021, 2022, and 2023',
    sourceId: COMPENDIUM_SOURCE_ID,
    compendiumPage: 226,
  },
  {
    id: 'vellore',
    name: 'Vellore',
    type: 'District',
    pilotDistrictGroup: 'Vellore',
    parentDistrictNote: 'Official Police District.',
    populationLakhs2023: 16.6,
    womenPopulationLakhs2023: 8.3,
    areaSqKm: 2030.11,
    subDivisions: 3,
    policeStations: 25,
    awps: 3,
    commencedYearNote: 'Reporting in 2021, 2022, and 2023',
    sourceId: COMPENDIUM_SOURCE_ID,
    compendiumPage: 232,
  },
  {
    id: 'avadi',
    name: 'Avadi',
    type: 'Commissionerate',
    pilotDistrictGroup: 'Tiruvallur',
    parentDistrictNote:
      'Separate Police Commissionerate carved across parts of Thiruvallur/Chennai metro periphery. Do not merge into Chennai or Thiruvallur without documented justification.',
    populationLakhs2023: 4.2,
    womenPopulationLakhs2023: 2.1,
    areaSqKm: 915.11,
    subDivisions: 8,
    policeStations: 25,
    awps: 6,
    commencedYearNote: 'N/C in 2021 (commenced after 2021); reported in 2022 and 2023',
    sourceId: COMPENDIUM_SOURCE_ID,
    compendiumPage: 244,
  },
  {
    id: 'tambaram',
    name: 'Tambaram',
    type: 'Commissionerate',
    pilotDistrictGroup: 'Chengalpattu',
    parentDistrictNote:
      'Separate Police Commissionerate carved across parts of Chengalpattu/Chennai/Kanchipuram metro periphery. Do not merge into Chennai or Chengalpattu without documented justification.',
    populationLakhs2023: 8.0,
    womenPopulationLakhs2023: 4.0,
    areaSqKm: 650.0,
    subDivisions: 7,
    policeStations: 20,
    awps: 5,
    commencedYearNote: 'N/C in 2021 (commenced after 2021); reported in 2022 and 2023',
    sourceId: COMPENDIUM_SOURCE_ID,
    compendiumPage: 246,
  },
];

export const CRIME_CATEGORIES: CrimeDatabaseCategory[] = [
  {
    id: 'total-ipc',
    name: 'Total IPC Crimes',
    classification: 'IPC',
    sectionOrAct: 'Indian Penal Code (All Heads)',
    groupName: 'Aggregate Crime Totals',
    description: 'Total cognizable crimes registered under the Indian Penal Code.',
  },
  {
    id: 'total-sll',
    name: 'Total SLL Crimes',
    classification: 'SLL',
    sectionOrAct: 'Special & Local Laws (All Heads)',
    groupName: 'Aggregate Crime Totals',
    description: 'Total cognizable crimes registered under Special and Local Laws.',
  },
  {
    id: 'total-ipc-sll',
    name: 'Total IPC + SLL Crimes',
    classification: 'IPC+SLL',
    sectionOrAct: 'IPC & SLL Combined',
    groupName: 'Aggregate Crime Totals',
    description: 'Combined total of all cognizable IPC and SLL cases registered.',
  },
  {
    id: 'women-total',
    name: 'Crime against Women (IPC + SLL)',
    classification: 'IPC+SLL',
    sectionOrAct: 'Table 7.1 Combined',
    groupName: 'Crime against Women',
    description: 'All IPC and SLL offences reported against women. Rate per lakh women population.',
  },
  {
    id: 'women-ipc-total',
    name: 'Total IPC Crimes against Women',
    classification: 'IPC',
    sectionOrAct: 'IPC (Table 7.2 col 99–101)',
    groupName: 'Crime against Women',
    description: 'Subset of crimes against women registered under IPC sections.',
  },
  {
    id: 'women-sll-total',
    name: 'Total SLL Crimes against Women',
    classification: 'SLL',
    sectionOrAct: 'SLL (Table 7.2 col 159–161)',
    groupName: 'Crime against Women',
    description: 'Subset of crimes against women registered under Special & Local Laws.',
  },
  {
    id: 'rape-376',
    name: 'Rape',
    classification: 'IPC',
    sectionOrAct: 'Sec. 376 IPC',
    groupName: 'Crime against Women',
    description: 'Rape cases registered against women (Table 7.2 col 63–65). Rate per lakh women population.',
  },
  {
    id: 'assault-women-354',
    name: 'Assault on Women with Intent to Outrage Modesty',
    classification: 'IPC',
    sectionOrAct: 'Sec. 354 IPC',
    groupName: 'Crime against Women',
    description: 'Assault on women cases (Table 7.2 col 81–83). Rate per lakh women population.',
  },
  {
    id: 'pocso-girl-child',
    name: 'POCSO Act (Girl Child Victims)',
    classification: 'SLL',
    sectionOrAct: 'POCSO Act, 2012',
    groupName: 'Crime against Women',
    description: 'Cases under the POCSO Act involving girl child victims (Table 7.2 col 135–137).',
  },
  {
    id: 'children-total',
    name: 'Crime against Children (IPC + SLL)',
    classification: 'IPC+SLL',
    sectionOrAct: 'Table 8.1 Combined',
    groupName: 'Crime against Children',
    description: 'Combined IPC and SLL offences against children.',
  },
  {
    id: 'cyber-crimes',
    name: 'Cyber Crimes',
    classification: 'IPC+SLL',
    sectionOrAct: 'IT Act / IPC Cyber Heads',
    groupName: 'Cyber Crime',
    description: 'Total cyber crimes registered (Table 16.1).',
  },
  {
    id: 'violent-crimes',
    name: 'Violent Crimes Total',
    classification: 'IPC',
    sectionOrAct: 'Table 3.1 IPC Violent Heads',
    groupName: 'Major IPC Heads',
    description: 'Aggregate total of violent IPC crimes reported in Table 3.1.',
  },
  {
    id: 'murder-302',
    name: 'Murder',
    classification: 'IPC',
    sectionOrAct: 'Sec. 302 IPC',
    groupName: 'Major IPC Heads',
    description: 'Murder cases registered (Table 1.7, p. 16).',
  },
  {
    id: 'robbery',
    name: 'Robbery',
    classification: 'IPC',
    sectionOrAct: 'Sec. 392–398 IPC',
    groupName: 'Major IPC Heads',
    description: 'Robbery cases registered (Table 1.7, p. 46).',
  },
  {
    id: 'theft-total',
    name: 'Theft (Total)',
    classification: 'IPC',
    sectionOrAct: 'Sec. 379–382 IPC',
    groupName: 'Major IPC Heads',
    description: 'Total theft cases registered (Table 1.7, p. 44).',
  },
  {
    id: 'burglary-total',
    name: 'Burglary (Total)',
    classification: 'IPC',
    sectionOrAct: 'Sec. 449–460 IPC',
    groupName: 'Major IPC Heads',
    description: 'Total burglary cases registered (Table 1.7, p. 45).',
  },
];

const STATS_REPORT_NAME = 'Tamil Nadu Crime Review – 2023 Statistics';
const VERIFIED_CHECKED: CrimeDatabaseVerificationStatus = 'Verified – Source Value Checked';
const PENDING_REVIEW: CrimeDatabaseVerificationStatus = 'Pending – Requires Manual Review';
const MISSING_NOT_REPORTED: CrimeDatabaseVerificationStatus = 'Missing – Not Reported';
const INCORRECT_MISMATCH: CrimeDatabaseVerificationStatus = 'Incorrect – Source Mismatch';
const NC_NOTE = 'N/C – Not Commenced (Avadi & Tambaram Commissionerates commenced after 2021)';

const WOMEN_2023_RATE_MISMATCHES: Record<string, { seedRate: number; t72Rate: number }> = {
  kanchipuram: { seedRate: 11.2, t72Rate: 11.3 },
  avadi: { seedRate: 96.2, t72Rate: 95.7 },
  tambaram: { seedRate: 40.5, t72Rate: 40.4 },
};

const SOURCE_CHECKED_MULTIYEAR_TABLES = new Set(['total-ipc', 'total-sll', 'total-ipc-sll']);

function getAuditedMultiYearMeta(
  categoryId: string,
  unitId: string,
  year: 2021 | 2022 | 2023,
  cases: number | null,
  tableNumber: string
): { status: CrimeDatabaseVerificationStatus; auditNote: string } {
  if (cases === null && year === 2021) {
    return {
      status: MISSING_NOT_REPORTED,
      auditNote: 'Audit 2026-12-14: Confirmed N/C (Not Commenced) in source table; stored strictly as null.',
    };
  }
  if (SOURCE_CHECKED_MULTIYEAR_TABLES.has(categoryId)) {
    return {
      status: VERIFIED_CHECKED,
      auditNote: `Audit 2026-12-14: Numerically verified against extracted ${tableNumber} of tn_cr_statistics_2023_a094d7a0.pdf.`,
    };
  }
  if (categoryId === 'women-total' && year === 2023) {
    const mismatch = WOMEN_2023_RATE_MISMATCHES[unitId];
    if (mismatch) {
      return {
        status: INCORRECT_MISMATCH,
        auditNote: `Audit 2026-12-14: Cases & victims match Table 7.2, but crime rate differs slightly (${mismatch.seedRate} stored from T7.1 vs ${mismatch.t72Rate} in Table 7.2 due to denominator rounding). Original value preserved.`,
      };
    }
    return {
      status: VERIFIED_CHECKED,
      auditNote: 'Audit 2026-12-14: 2023 cases, victims, and rate verified against Table 7.2 of tn_cr_statistics_2023_a094d7a0.pdf.',
    };
  }
  if (categoryId === 'children-total' && unitId === 'chennai' && year === 2023) {
    return {
      status: PENDING_REVIEW,
      auditNote: 'Audit 2026-12-14: 2023 Chennai count (573) & rate (9.5) cross-match Table 8.4 detail, but Table 8.1 summary page could not be extracted automatically (embedded font stream error). Requires manual visual check.',
    };
  }
  if (categoryId === 'cyber-crimes' && unitId === 'chennai' && year === 2023) {
    return {
      status: PENDING_REVIEW,
      auditNote: 'Audit 2026-12-14: 2023 Chennai count (1352) cross-matches cyber detail table, but Table 16.1 summary page could not be extracted automatically (embedded font stream error). Requires manual visual check.',
    };
  }
  return {
    status: PENDING_REVIEW,
    auditNote: `Audit 2026-12-14: ${tableNumber} summary page could not be programmatically extracted from PDF text stream (embedded font error). Kept pending for manual visual verification.`,
  };
}

const UNIT_POP_2023: Record<string, number> = {
  chennai: 60.6,
  chengalpattu: 24.3,
  thiruvallur: 25.2,
  kanchipuram: 9.7,
  vellore: 16.6,
  avadi: 4.2,
  tambaram: 8.0,
};

const UNIT_WOMEN_POP_2023: Record<string, number> = {
  chennai: 30.3,
  chengalpattu: 12.2,
  thiruvallur: 12.6,
  kanchipuram: 4.9,
  vellore: 8.3,
  avadi: 2.1,
  tambaram: 4.0,
};

function buildMultiYearRows(
  categoryId: string,
  classification: 'IPC' | 'SLL' | 'IPC+SLL',
  tableNumber: string,
  data: Record<
    string,
    {
      y2021: number | null;
      y2022: number | null;
      y2023: number;
      rate2023: number | null;
      victims2023?: number | null;
      useWomenPop?: boolean;
      extraNote?: string;
    }
  >
): AnnualCrimeStatistic[] {
  const rows: AnnualCrimeStatistic[] = [];
  Object.entries(data).forEach(([unitId, vals]) => {
    const pop2023 = vals.useWomenPop ? UNIT_WOMEN_POP_2023[unitId] : UNIT_POP_2023[unitId];
    ([2021, 2022, 2023] as const).forEach((year) => {
      const cases =
        year === 2021 ? vals.y2021 : year === 2022 ? vals.y2022 : vals.y2023;
      const isNc2021 = year === 2021 && cases === null;
      const auditMeta = getAuditedMultiYearMeta(categoryId, unitId, year, cases, tableNumber);
      rows.push({
        id: `${unitId}-${categoryId}-${year}`,
        reportingUnitId: unitId,
        categoryId,
        year,
        registeredCases: cases,
        victims: year === 2023 ? (vals.victims2023 ?? null) : null,
        populationLakhs: year === 2023 ? pop2023 : null,
        crimeRate: year === 2023 ? vals.rate2023 : null,
        classification,
        sourceId: STATS_SOURCE_ID,
        reportName: STATS_REPORT_NAME,
        tableNumber,
        originalSourceRef: `${STATS_REPORT_NAME} — ${tableNumber}`,
        verificationStatus: auditMeta.status,
        auditNote: auditMeta.auditNote,
        notes: isNc2021
          ? NC_NOTE
          : year < 2023
          ? vals.extraNote || 'Victims, population, and crime rate not provided for this year in the extracted summary table.'
          : vals.extraNote,
      });
    });
  });
  return rows;
}

function build2023Rows(
  categoryId: string,
  classification: 'IPC' | 'SLL' | 'IPC+SLL',
  tableNumber: string,
  data: Record<
    string,
    {
      cases: number;
      victims: number | null;
      rate: number | null;
      useWomenPop?: boolean;
      note?: string;
    }
  >
): AnnualCrimeStatistic[] {
  return Object.entries(data).map(([unitId, vals]) => ({
    id: `${unitId}-${categoryId}-2023`,
    reportingUnitId: unitId,
    categoryId,
    year: 2023 as const,
    registeredCases: vals.cases,
    victims: vals.victims,
    populationLakhs: vals.useWomenPop ? UNIT_WOMEN_POP_2023[unitId] : UNIT_POP_2023[unitId],
    crimeRate: vals.rate,
    classification,
    sourceId: STATS_SOURCE_ID,
    reportName: STATS_REPORT_NAME,
    tableNumber,
    originalSourceRef: `${STATS_REPORT_NAME} — ${tableNumber}`,
    verificationStatus: VERIFIED_CHECKED,
    auditNote: `Audit 2026-12-14: Numerically verified against extracted ${tableNumber} of tn_cr_statistics_2023_a094d7a0.pdf.`,
    notes: vals.note,
  }));
}

export const OFFICIAL_CRIME_STATISTICS: AnnualCrimeStatistic[] = [
  // Table 1.4 – Total IPC Crimes (2021–2023)
  ...buildMultiYearRows('total-ipc', 'IPC', 'Table 1.4', {
    chennai: { y2021: 46077, y2022: 15086, y2023: 15698, rate2023: 259.0 },
    chengalpattu: { y2021: 8076, y2022: 2880, y2023: 4897, rate2023: 201.5 },
    thiruvallur: { y2021: 3751, y2022: 2998, y2023: 3113, rate2023: 123.5 },
    kanchipuram: { y2021: 3300, y2022: 1978, y2023: 6409, rate2023: 660.7 },
    vellore: { y2021: 2050, y2022: 2336, y2023: 4631, rate2023: 279.0 },
    avadi: { y2021: null, y2022: 4801, y2023: 4522, rate2023: 1076.7 },
    tambaram: { y2021: null, y2022: 4635, y2023: 5560, rate2023: 695.0 },
  }),

  // Table 1.5 – Total SLL Crimes (2021–2023)
  ...buildMultiYearRows('total-sll', 'SLL', 'Table 1.5', {
    chennai: { y2021: 69170, y2022: 24052, y2023: 20804, rate2023: 343.3 },
    chengalpattu: { y2021: 6779, y2022: 4874, y2023: 6211, rate2023: 255.6 },
    thiruvallur: { y2021: 13640, y2022: 3803, y2023: 8904, rate2023: 353.3 },
    kanchipuram: { y2021: 9025, y2022: 2808, y2023: 4373, rate2023: 450.8 },
    vellore: { y2021: 7095, y2022: 4370, y2023: 5516, rate2023: 332.3 },
    avadi: { y2021: null, y2022: 5470, y2023: 11347, rate2023: 2701.7 },
    tambaram: { y2021: null, y2022: 5600, y2023: 7065, rate2023: 883.1 },
  }),

  // Table 1.6 – Total IPC + SLL Crimes (2021–2023)
  ...buildMultiYearRows('total-ipc-sll', 'IPC+SLL', 'Table 1.6', {
    chennai: { y2021: 115247, y2022: 39138, y2023: 36502, rate2023: 602.3 },
    chengalpattu: { y2021: 14855, y2022: 7754, y2023: 11108, rate2023: 457.1 },
    thiruvallur: { y2021: 17391, y2022: 6801, y2023: 12017, rate2023: 476.9 },
    kanchipuram: { y2021: 12325, y2022: 4786, y2023: 10782, rate2023: 1111.5 },
    vellore: { y2021: 9145, y2022: 6706, y2023: 10147, rate2023: 611.3 },
    avadi: { y2021: null, y2022: 10271, y2023: 15869, rate2023: 3778.3 },
    tambaram: { y2021: null, y2022: 10235, y2023: 12625, rate2023: 1578.1 },
  }),

  // Table 7.1 – Crime against Women (IPC + SLL) (2021–2023) with 2023 Victims from T7.2
  ...buildMultiYearRows('women-total', 'IPC+SLL', 'Table 7.1 / T7.2', {
    chennai: { y2021: 874, y2022: 736, y2023: 745, rate2023: 24.6, victims2023: 861, useWomenPop: true, extraNote: '2023 victim count sourced from Table 7.2.' },
    chengalpattu: { y2021: 88, y2022: 64, y2023: 96, rate2023: 7.9, victims2023: 96, useWomenPop: true, extraNote: '2023 victim count sourced from Table 7.2.' },
    thiruvallur: { y2021: 181, y2022: 117, y2023: 131, rate2023: 10.4, victims2023: 131, useWomenPop: true, extraNote: '2023 victim count sourced from Table 7.2.' },
    kanchipuram: { y2021: 62, y2022: 51, y2023: 55, rate2023: 11.2, victims2023: 67, useWomenPop: true, extraNote: '2023 victim count sourced from Table 7.2.' },
    vellore: { y2021: 110, y2022: 106, y2023: 129, rate2023: 15.5, victims2023: 129, useWomenPop: true, extraNote: '2023 victim count sourced from Table 7.2.' },
    avadi: { y2021: null, y2022: 229, y2023: 202, rate2023: 96.2, victims2023: 233, useWomenPop: true, extraNote: '2023 victim count sourced from Table 7.2.' },
    tambaram: { y2021: null, y2022: 127, y2023: 162, rate2023: 40.5, victims2023: 162, useWomenPop: true, extraNote: '2023 victim count sourced from Table 7.2.' },
  }),

  // Table 7.2 – Total IPC Crimes against Women (2023)
  ...build2023Rows('women-ipc-total', 'IPC', 'Table 7.2 (col 99–101)', {
    chennai: { cases: 306, victims: 307, rate: 10.1, useWomenPop: true },
    chengalpattu: { cases: 32, victims: 32, rate: 2.6, useWomenPop: true },
    thiruvallur: { cases: 53, victims: 53, rate: 4.2, useWomenPop: true },
    kanchipuram: { cases: 20, victims: 20, rate: 4.1, useWomenPop: true },
    vellore: { cases: 53, victims: 53, rate: 6.4, useWomenPop: true },
    avadi: { cases: 56, victims: 56, rate: 26.5, useWomenPop: true },
    tambaram: { cases: 64, victims: 64, rate: 16.0, useWomenPop: true },
  }),

  // Table 7.2 – Total SLL Crimes against Women (2023)
  ...build2023Rows('women-sll-total', 'SLL', 'Table 7.2 (col 159–161)', {
    chennai: { cases: 439, victims: 554, rate: 14.5, useWomenPop: true },
    chengalpattu: { cases: 64, victims: 64, rate: 5.3, useWomenPop: true },
    thiruvallur: { cases: 78, victims: 78, rate: 6.2, useWomenPop: true },
    kanchipuram: { cases: 35, victims: 47, rate: 7.2, useWomenPop: true },
    vellore: { cases: 76, victims: 76, rate: 9.1, useWomenPop: true },
    avadi: { cases: 146, victims: 177, rate: 69.2, useWomenPop: true },
    tambaram: { cases: 98, victims: 98, rate: 24.4, useWomenPop: true },
  }),

  // Table 7.2 – Rape Sec. 376 IPC (2023)
  ...build2023Rows('rape-376', 'IPC', 'Table 7.2 (col 63–65)', {
    chennai: { cases: 20, victims: 20, rate: 0.7, useWomenPop: true },
    chengalpattu: { cases: 5, victims: 5, rate: 0.4, useWomenPop: true },
    thiruvallur: { cases: 8, victims: 8, rate: 0.6, useWomenPop: true },
    kanchipuram: { cases: 5, victims: 5, rate: 1.0, useWomenPop: true },
    vellore: { cases: 5, victims: 5, rate: 0.6, useWomenPop: true },
    avadi: { cases: 9, victims: 9, rate: 4.3, useWomenPop: true },
    tambaram: { cases: 11, victims: 11, rate: 2.7, useWomenPop: true },
  }),

  // Table 7.2 – Assault on Women Sec. 354 IPC (2023)
  ...build2023Rows('assault-women-354', 'IPC', 'Table 7.2 (col 81–83)', {
    chennai: { cases: 166, victims: 167, rate: 5.5, useWomenPop: true },
    chengalpattu: { cases: 15, victims: 15, rate: 1.2, useWomenPop: true },
    thiruvallur: { cases: 22, victims: 22, rate: 1.7, useWomenPop: true },
    kanchipuram: { cases: 9, victims: 9, rate: 1.9, useWomenPop: true },
    vellore: { cases: 14, victims: 14, rate: 1.7, useWomenPop: true },
    avadi: { cases: 15, victims: 15, rate: 7.1, useWomenPop: true },
    tambaram: { cases: 27, victims: 27, rate: 6.7, useWomenPop: true },
  }),

  // Table 7.2 – POCSO Act Girl Child Victims (2023)
  ...build2023Rows('pocso-girl-child', 'SLL', 'Table 7.2 (col 135–137)', {
    chennai: { cases: 301, victims: 309, rate: 9.9, useWomenPop: true },
    chengalpattu: { cases: 49, victims: 49, rate: 4.0, useWomenPop: true },
    thiruvallur: { cases: 66, victims: 66, rate: 5.2, useWomenPop: true },
    kanchipuram: { cases: 23, victims: 23, rate: 4.7, useWomenPop: true },
    vellore: { cases: 70, victims: 70, rate: 8.4, useWomenPop: true },
    avadi: { cases: 101, victims: 105, rate: 47.9, useWomenPop: true },
    tambaram: { cases: 87, victims: 87, rate: 21.7, useWomenPop: true },
  }),

  // Table 8.1 – Crime against Children (IPC+SLL) (2021–2023)
  ...buildMultiYearRows('children-total', 'IPC+SLL', 'Table 8.1', {
    chennai: { y2021: 546, y2022: 514, y2023: 573, rate2023: 9.5 },
    chengalpattu: { y2021: 72, y2022: 71, y2023: 110, rate2023: 4.5 },
    thiruvallur: { y2021: 115, y2022: 61, y2023: 138, rate2023: 5.5 },
    kanchipuram: { y2021: 34, y2022: 108, y2023: 78, rate2023: 8.0 },
    vellore: { y2021: 73, y2022: 70, y2023: 72, rate2023: 4.3 },
    avadi: { y2021: null, y2022: 198, y2023: 204, rate2023: 48.6 },
    tambaram: { y2021: null, y2022: 80, y2023: 97, rate2023: 12.1 },
  }),

  // Table 16.1 – Cyber Crimes (2021–2023)
  ...buildMultiYearRows('cyber-crimes', 'IPC+SLL', 'Table 16.1', {
    chennai: { y2021: 76, y2022: 271, y2023: 1352, rate2023: 22.3 },
    chengalpattu: { y2021: 1, y2022: 36, y2023: 164, rate2023: 6.7 },
    thiruvallur: { y2021: 36, y2022: 88, y2023: 137, rate2023: 5.4 },
    kanchipuram: { y2021: 23, y2022: 20, y2023: 71, rate2023: 7.3 },
    vellore: { y2021: 3, y2022: 40, y2023: 48, rate2023: 2.9 },
    avadi: { y2021: null, y2022: 38, y2023: 361, rate2023: 86.0 },
    tambaram: { y2021: null, y2022: 16, y2023: 78, rate2023: 9.8 },
  }),

  // Table 3.1 – Violent Crimes Total (2023)
  ...build2023Rows('violent-crimes', 'IPC', 'Table 3.1', {
    chennai: { cases: 1164, victims: null, rate: null, note: 'Victim count and rate not extracted from Table 3.1 summary.' },
    chengalpattu: { cases: 189, victims: null, rate: null, note: 'Victim count and rate not extracted from Table 3.1 summary.' },
    thiruvallur: { cases: 306, victims: null, rate: null, note: 'Victim count and rate not extracted from Table 3.1 summary.' },
    kanchipuram: { cases: 132, victims: null, rate: null, note: 'Victim count and rate not extracted from Table 3.1 summary.' },
    vellore: { cases: 187, victims: null, rate: null, note: 'Victim count and rate not extracted from Table 3.1 summary.' },
    avadi: { cases: 280, victims: null, rate: null, note: 'Victim count and rate not extracted from Table 3.1 summary.' },
    tambaram: { cases: 391, victims: null, rate: null, note: 'Victim count and rate not extracted from Table 3.1 summary.' },
  }),

  // Table 1.7 p.16 – Murder Sec. 302 IPC (2023)
  ...build2023Rows('murder-302', 'IPC', 'Table 1.7 (p. 16)', {
    chennai: { cases: 105, victims: 106, rate: 1.7 },
    chengalpattu: { cases: 31, victims: 33, rate: 1.3 },
    thiruvallur: { cases: 30, victims: 30, rate: 1.2 },
    kanchipuram: { cases: 36, victims: 36, rate: 3.7 },
    vellore: { cases: 24, victims: 24, rate: 1.4 },
    avadi: { cases: 57, victims: 65, rate: 13.6 },
    tambaram: { cases: 50, victims: 51, rate: 6.3 },
  }),

  // Table 1.7 p.46 – Robbery (2023)
  ...build2023Rows('robbery', 'IPC', 'Table 1.7 (p. 46)', {
    chennai: { cases: 326, victims: 326, rate: 5.4 },
    chengalpattu: { cases: 32, victims: 32, rate: 1.3 },
    thiruvallur: { cases: 41, victims: 41, rate: 1.6 },
    kanchipuram: { cases: 22, victims: 22, rate: 2.3 },
    vellore: { cases: 11, victims: 11, rate: 0.7 },
    avadi: { cases: 34, victims: 34, rate: 8.1 },
    tambaram: { cases: 152, victims: 152, rate: 19.0 },
  }),

  // Table 1.7 p.44 – Theft Total (2023)
  ...build2023Rows('theft-total', 'IPC', 'Table 1.7 (p. 44)', {
    chennai: { cases: 3333, victims: 3333, rate: 55.0 },
    chengalpattu: { cases: 104, victims: 104, rate: 4.3 },
    thiruvallur: { cases: 186, victims: 186, rate: 7.4 },
    kanchipuram: { cases: 100, victims: 100, rate: 10.3 },
    vellore: { cases: 202, victims: 203, rate: 12.2 },
    avadi: { cases: 570, victims: 570, rate: 135.7 },
    tambaram: { cases: 1550, victims: 1550, rate: 194.0 },
  }),

  // Table 1.7 p.45 – Burglary Total (2023)
  ...build2023Rows('burglary-total', 'IPC', 'Table 1.7 (p. 45)', {
    chennai: { cases: 368, victims: 368, rate: 6.1 },
    chengalpattu: { cases: 92, victims: 92, rate: 3.8 },
    thiruvallur: { cases: 115, victims: 115, rate: 4.6 },
    kanchipuram: { cases: 33, victims: 33, rate: 3.4 },
    vellore: { cases: 60, victims: 60, rate: 3.6 },
    avadi: { cases: 238, victims: 238, rate: 56.7 },
    tambaram: { cases: 212, victims: 212, rate: 26.5 },
  }),
];

export const INITIAL_CRIME_DATABASE_STATE: CrimeDatabaseState = {
  units: REPORTING_UNITS,
  categories: CRIME_CATEGORIES,
  sources: CRIME_DATA_SOURCES,
  statistics: OFFICIAL_CRIME_STATISTICS,
};

export const TN_STATE_REFERENCE_2023 = {
  totalIpc: { y2021: 322852, y2022: 193913, y2023: 203804, populationLakhs: 769.4, rate2023: 264.9 },
  totalSll: { y2021: 433901, y2022: 279543, y2023: 335847, populationLakhs: 769.4, rate2023: 436.5 },
  totalIpcSll: { y2021: 756753, y2022: 473456, y2023: 539651, populationLakhs: 769.4, rate2023: 701.4 },
  womenTotal2023: { cases: 8943, victims: 9463, rate: 23.2 },
};

export const CRIME_DATABASE_AUDIT_SUMMARY = {
  auditDate: '2026-12-14',
  totalChecked: 196,
  verifiedCount: 131,
  incorrectCount: 3,
  pendingCount: 50,
  missingCount: 12,
  duplicatesFound: 0,
  reportingUnitMappingErrors: 0,
  aggregateChecks: [
    {
      label: 'Total IPC + Total SLL = Total IPC+SLL (2021–2023)',
      passed: true,
      detail: '19 of 19 non-null unit-year pairs match exactly (0 discrepancies).',
    },
    {
      label: 'Women IPC + Women SLL = Women Total (2023)',
      passed: true,
      detail: '7 of 7 reporting units match Table 7.2 totals exactly.',
    },
    {
      label: '7-Unit Sum vs TN State Total — IPC (2023)',
      passed: true,
      detail: '44,830 / 203,804 (22.0%). Strict subset; Railway Chennai is reported separately in source.',
    },
    {
      label: '7-Unit Sum vs TN State Total — SLL (2023)',
      passed: true,
      detail: '64,220 / 335,847 (19.1%). Strict subset; Railway Chennai is reported separately in source.',
    },
    {
      label: '7-Unit Sum vs TN State Total — IPC+SLL (2023)',
      passed: true,
      detail: '109,050 / 539,651 (20.2%). Strict subset.',
    },
    {
      label: '7-Unit Sum vs TN State Total — Women Total (2023)',
      passed: true,
      detail: '1,520 / 8,943 (17.0%). Strict subset.',
    },
  ],
  discrepancies: [
    {
      recordId: 'kanchipuram-women-total-2023',
      unit: 'Kanchipuram',
      field: 'crimeRate',
      storedValue: '11.2',
      sourceValue: '11.3 (Table 7.2)',
      reason: 'Rounding / women-population denominator precision difference between Table 7.1 summary and Table 7.2.',
    },
    {
      recordId: 'avadi-women-total-2023',
      unit: 'Avadi',
      field: 'crimeRate',
      storedValue: '96.2',
      sourceValue: '95.7 (Table 7.2)',
      reason: 'Table 7.1 uses rounded 2.1L denominator (202/2.1 = 96.2) vs unrounded women population in Table 7.2 (95.7).',
    },
    {
      recordId: 'tambaram-women-total-2023',
      unit: 'Tambaram',
      field: 'crimeRate',
      storedValue: '40.5',
      sourceValue: '40.4 (Table 7.2)',
      reason: 'Rounding / women-population denominator precision difference between Table 7.1 summary and Table 7.2.',
    },
  ],
  scopeNotes: [
    'Railway Chennai appears as a separate unit in SCRB 2023 tables and is excluded from the 7 geographic pilot reporting units.',
    'Tables 7.1, 8.1, and 16.1 summary pages returned embedded font stream errors during automated PDF text extraction; 50 rows are flagged Pending – Requires Manual Review.',
    '12 Avadi/Tambaram 2021 rows are genuinely N/C (Not Commenced) and remain stored as null (Missing – Not Reported).',
    'No existing records were deleted or numerically overwritten during this audit.',
  ],
};

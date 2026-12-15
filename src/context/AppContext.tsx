import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_CITIZEN_REPORTS,
  INITIAL_CRIME_RECORDS,
  INITIAL_INFRASTRUCTURE,
} from '../data/sampleData';
import {
  CitizenReport,
  CrimeRecord,
  InfrastructurePoint,
  ReportStatus,
  SupportedDistrict,
  UserProfile,
  UserRole,
} from '../types/safecity';

const STORAGE_KEYS = {
  user: 'safecity_tn_user',
  district: 'safecity_tn_district',
  crimes: 'safecity_tn_crimes',
  reports: 'safecity_tn_reports',
  infrastructure: 'safecity_tn_infra',
};

interface AppContextValue {
  user: UserProfile | null;
  selectedDistrict: SupportedDistrict;
  setSelectedDistrict: (district: SupportedDistrict) => void;
  crimeRecords: CrimeRecord[];
  citizenReports: CitizenReport[];
  infrastructure: InfrastructurePoint[];
  login: (role: UserRole, overrides?: Partial<UserProfile>) => void;
  registerCitizen: (profile: Omit<UserProfile, 'id' | 'role'>) => void;
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  submitCitizenReport: (
    report: Omit<CitizenReport, 'id' | 'status' | 'submittedAt' | 'updatedAt'>
  ) => CitizenReport;
  updateReportStatus: (
    reportId: string,
    status: ReportStatus,
    assignedStation?: string,
    policeNotes?: string
  ) => void;
  addCrimeRecord: (record: Omit<CrimeRecord, 'id' | 'source'>) => void;
  addCctvRecord: (record: Omit<InfrastructurePoint, 'id' | 'type' | 'lastUpdated'>) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => loadJson(STORAGE_KEYS.user, null));
  const [selectedDistrict, setSelectedDistrict] = useState<SupportedDistrict>(() =>
    loadJson(STORAGE_KEYS.district, 'Chennai')
  );
  const [crimeRecords, setCrimeRecords] = useState<CrimeRecord[]>(() =>
    loadJson(STORAGE_KEYS.crimes, INITIAL_CRIME_RECORDS)
  );
  const [citizenReports, setCitizenReports] = useState<CitizenReport[]>(() =>
    loadJson(STORAGE_KEYS.reports, INITIAL_CITIZEN_REPORTS)
  );
  const [infrastructure, setInfrastructure] = useState<InfrastructurePoint[]>(() =>
    loadJson(STORAGE_KEYS.infrastructure, INITIAL_INFRASTRUCTURE)
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.district, JSON.stringify(selectedDistrict));
  }, [selectedDistrict]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.crimes, JSON.stringify(crimeRecords));
  }, [crimeRecords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(citizenReports));
  }, [citizenReports]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.infrastructure, JSON.stringify(infrastructure));
  }, [infrastructure]);

  const login = (role: UserRole, overrides?: Partial<UserProfile>) => {
    const demoUser: UserProfile =
      role === 'police'
        ? {
            id: 'POL-TN-001',
            name: overrides?.name || 'Inspector Meenakshi Sundaram',
            email: overrides?.email || 'inspector.demo@tnpolice.gov.example',
            role: 'police',
            district: overrides?.district || selectedDistrict,
            phone: overrides?.phone || '044-2345-2320',
            badgeNumber: 'TN-DEMO-4082',
            stationName: `${overrides?.district || selectedDistrict} District Control Desk`,
          }
        : {
            id: 'CIT-TN-001',
            name: overrides?.name || 'Divya Krishnan',
            email: overrides?.email || 'divya.demo@example.com',
            role: 'citizen',
            district: overrides?.district || selectedDistrict,
            phone: overrides?.phone || '98400-11223',
            emergencyContact: '98400-99881',
          };
    setUser(demoUser);
    setSelectedDistrict(demoUser.district);
  };

  const registerCitizen = (profile: Omit<UserProfile, 'id' | 'role'>) => {
    const newUser: UserProfile = {
      ...profile,
      id: `CIT-TN-${Math.floor(100 + Math.random() * 900)}`,
      role: 'citizen',
    };
    setUser(newUser);
    setSelectedDistrict(newUser.district);
  };

  const logout = () => setUser(null);

  const updateProfile = (updates: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...updates } : null));
    if (updates.district) setSelectedDistrict(updates.district);
  };

  const submitCitizenReport: AppContextValue['submitCitizenReport'] = (input) => {
    const now = new Date().toISOString();
    const newReport: CitizenReport = {
      ...input,
      id: `RPT-2026-${Math.floor(1050 + Math.random() * 8900)}`,
      status: 'Submitted',
      submittedAt: now,
      updatedAt: now,
    };
    setCitizenReports((prev) => [newReport, ...prev]);
    return newReport;
  };

  const updateReportStatus: AppContextValue['updateReportStatus'] = (
    reportId,
    status,
    assignedStation,
    policeNotes
  ) => {
    const now = new Date().toISOString();
    setCitizenReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status,
              assignedStation: assignedStation ?? r.assignedStation,
              policeNotes: policeNotes ?? r.policeNotes,
              updatedAt: now,
            }
          : r
      )
    );
  };

  const addCrimeRecord: AppContextValue['addCrimeRecord'] = (record) => {
    const prefix = record.district.slice(0, 3).toUpperCase();
    const newRec: CrimeRecord = {
      ...record,
      id: `DEMO-${prefix}-${Math.floor(100 + Math.random() * 899)}`,
      source: 'SAMPLE DATA (Police Console Entry)',
    };
    setCrimeRecords((prev) => [newRec, ...prev]);
  };

  const addCctvRecord: AppContextValue['addCctvRecord'] = (record) => {
    const prefix = record.district.slice(0, 3).toUpperCase();
    const newPoint: InfrastructurePoint = {
      ...record,
      id: `INF-${prefix}-CC${Math.floor(100 + Math.random() * 899)}`,
      type: 'cctv',
      lastUpdated: new Date().toISOString().slice(0, 10),
    };
    setInfrastructure((prev) => [newPoint, ...prev]);
  };

  const resetDemoData = () => {
    setCrimeRecords(INITIAL_CRIME_RECORDS);
    setCitizenReports(INITIAL_CITIZEN_REPORTS);
    setInfrastructure(INITIAL_INFRASTRUCTURE);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        selectedDistrict,
        setSelectedDistrict,
        crimeRecords,
        citizenReports,
        infrastructure,
        login,
        registerCitizen,
        logout,
        updateProfile,
        submitCitizenReport,
        updateReportStatus,
        addCrimeRecord,
        addCctvRecord,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

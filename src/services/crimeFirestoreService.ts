import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AnnualCrimeStatistic,
  CrimeDatabaseCategory,
  CrimeDataSource,
  ReportingUnit,
} from '../types/crimeDatabase';

export const COLLECTIONS = {
  units: 'reporting_units',
  categories: 'crime_categories',
  sources: 'crime_data_sources',
  statistics: 'annual_crime_statistics',
} as const;

/**
 * Remove undefined object keys because Cloud Firestore rejects undefined field values.
 * Null values (such as N/C missing counts) are strictly preserved.
 */
function sanitizeForFirestore<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  Object.entries(obj).forEach(([key, value]) => {
    if (value !== undefined) {
      out[key] = value;
    }
  });
  return out as Partial<T>;
}

export async function signInWithGoogleForAdmin() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebaseAdmin() {
  await signOut(auth);
}

export interface FirestoreCounts {
  units: number;
  categories: number;
  sources: number;
  statistics: number;
}

async function countQuery(q: ReturnType<typeof query>, collectionPath: string): Promise<number> {
  try {
    const snap = await getCountFromServer(q);
    return snap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionPath);
  }
}

export async function getFirestoreCollectionCounts(): Promise<FirestoreCounts> {
  const unitsQuery = query(
    collection(db, COLLECTIONS.units),
    where('pilotDistrictGroup', 'in', [
      'Chennai',
      'Chengalpattu',
      'Tiruvallur',
      'Kanchipuram',
      'Vellore',
    ])
  );
  const categoriesQuery = query(
    collection(db, COLLECTIONS.categories),
    where('classification', 'in', ['IPC', 'SLL', 'IPC+SLL'])
  );
  const sourcesQuery = query(
    collection(db, COLLECTIONS.sources),
    where('year', '>=', 2000)
  );
  const statisticsQuery = query(
    collection(db, COLLECTIONS.statistics),
    where('year', 'in', [2021, 2022, 2023])
  );

  const [units, categories, sources, statistics] = await Promise.all([
    countQuery(unitsQuery, COLLECTIONS.units),
    countQuery(categoriesQuery, COLLECTIONS.categories),
    countQuery(sourcesQuery, COLLECTIONS.sources),
    countQuery(statisticsQuery, COLLECTIONS.statistics),
  ]);

  return { units, categories, sources, statistics };
}

export async function fetchStatisticsFromFirestore(): Promise<AnnualCrimeStatistic[]> {
  try {
    const q = query(
      collection(db, COLLECTIONS.statistics),
      where('year', 'in', [2021, 2022, 2023]),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AnnualCrimeStatistic);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTIONS.statistics);
  }
}

export interface MigrationResult {
  unitsWritten: number;
  categoriesWritten: number;
  sourcesWritten: number;
  statisticsWritten: number;
  verifiedCounts: FirestoreCounts;
  completedAt: string;
}

/**
 * Idempotent batch migration from localStorage / seed into Cloud Firestore.
 * Uses deterministic document IDs so running migration multiple times never duplicates rows.
 * Never deletes or alters existing localStorage records.
 */
export async function migrateCrimeDatabaseToFirestore(payload: {
  units: ReportingUnit[];
  categories: CrimeDatabaseCategory[];
  sources: CrimeDataSource[];
  statistics: AnnualCrimeStatistic[];
}): Promise<MigrationResult> {
  const { units, categories, sources, statistics } = payload;

  try {
    // Batch 1: Reference entities (7 units + 16 categories + 2 sources = 25 docs)
    const refBatch = writeBatch(db);
    units.forEach((u) => {
      refBatch.set(
        doc(db, COLLECTIONS.units, u.id),
        sanitizeForFirestore(u as unknown as Record<string, unknown>)
      );
    });
    categories.forEach((c) => {
      refBatch.set(
        doc(db, COLLECTIONS.categories, c.id),
        sanitizeForFirestore(c as unknown as Record<string, unknown>)
      );
    });
    sources.forEach((s) => {
      refBatch.set(
        doc(db, COLLECTIONS.sources, s.id),
        sanitizeForFirestore(s as unknown as Record<string, unknown>)
      );
    });
    await refBatch.commit();

    // Batch 2: Annual crime statistics (chunked safely under Firestore's 500-op batch limit)
    const CHUNK_SIZE = 100;
    for (let i = 0; i < statistics.length; i += CHUNK_SIZE) {
      const chunk = statistics.slice(i, i + CHUNK_SIZE);
      const statBatch = writeBatch(db);
      chunk.forEach((row) => {
        const deterministicId = `${row.reportingUnitId}-${row.categoryId}-${row.year}`;
        const docData = sanitizeForFirestore({
          ...row,
          id: deterministicId,
        } as unknown as Record<string, unknown>);
        statBatch.set(doc(db, COLLECTIONS.statistics, deterministicId), docData);
      });
      await statBatch.commit();
    }

    const verifiedCounts = await getFirestoreCollectionCounts();
    return {
      unitsWritten: units.length,
      categoriesWritten: categories.length,
      sourcesWritten: sources.length,
      statisticsWritten: statistics.length,
      verifiedCounts,
      completedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COLLECTIONS.statistics);
  }
}

export async function saveStatisticToFirestore(record: AnnualCrimeStatistic): Promise<void> {
  const deterministicId = `${record.reportingUnitId}-${record.categoryId}-${record.year}`;
  const path = `${COLLECTIONS.statistics}/${deterministicId}`;
  try {
    await setDoc(
      doc(db, COLLECTIONS.statistics, deterministicId),
      sanitizeForFirestore({
        ...record,
        id: deterministicId,
      } as unknown as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

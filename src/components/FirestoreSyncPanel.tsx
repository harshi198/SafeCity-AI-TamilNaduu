import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  DownloadCloud,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import {
  activeFirebaseProjectId,
  activeFirestoreDatabaseId,
  auth,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  fetchStatisticsFromFirestore,
  FirestoreCounts,
  getFirestoreCollectionCounts,
  migrateCrimeDatabaseToFirestore,
  signInWithGoogleForAdmin,
  signOutFirebaseAdmin,
} from '../services/crimeFirestoreService';
import {
  AnnualCrimeStatistic,
  CrimeDatabaseCategory,
  CrimeDataSource,
  ReportingUnit,
} from '../types/crimeDatabase';

interface FirestoreSyncPanelProps {
  units: ReportingUnit[];
  categories: CrimeDatabaseCategory[];
  sources: CrimeDataSource[];
  localStatistics: AnnualCrimeStatistic[];
  onLoadFromFirestore: (rows: AnnualCrimeStatistic[]) => void;
}

export function FirestoreSyncPanel({
  units,
  categories,
  sources,
  localStatistics,
  onLoadFromFirestore,
}: FirestoreSyncPanelProps) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(auth.currentUser);
  const [connStatus, setConnStatus] = useState<'checking' | 'connected' | 'offline'>('checking');
  const [remoteCounts, setRemoteCounts] = useState<FirestoreCounts | null>(null);
  const [busy, setBusy] = useState<'idle' | 'auth' | 'migrate' | 'load' | 'refresh'>('idle');
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
    });
    return unsub;
  }, []);

  const formatFirestoreErr = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    try {
      const parsed = JSON.parse(raw) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      const parts = [
        parsed.error || raw,
        parsed.operationType ? `op=${parsed.operationType}` : null,
        parsed.path ? `path=${parsed.path}` : null,
      ].filter(Boolean);
      return parts.join(' | ');
    } catch {
      return raw;
    }
  };

  const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        reject(new Error(`${label} timed out after ${ms / 1000}s.`));
      }, ms);
      promise
        .then((val) => {
          window.clearTimeout(timer);
          resolve(val);
        })
        .catch((err) => {
          window.clearTimeout(timer);
          reject(err);
        });
    });

  const refreshCounts = async () => {
    setBusy('refresh');
    setFeedback({
      type: 'info',
      message: `Checking Firestore counts on database "${activeFirestoreDatabaseId}"...`,
    });
    try {
      const counts = await withTimeout(
        getFirestoreCollectionCounts(),
        15000,
        'getFirestoreCollectionCounts'
      );
      setRemoteCounts(counts);
      setConnStatus('connected');
      const checkedAt = new Date().toLocaleTimeString();
      setFeedback({
        type: 'success',
        message: `Counts verified at ${checkedAt}: ${counts.statistics} annual_crime_statistics, ${counts.units} reporting_units, ${counts.categories} crime_categories, ${counts.sources} crime_data_sources.`,
      });
    } catch (err) {
      setConnStatus('offline');
      setFeedback({
        type: 'error',
        message: `Check Counts failed: ${formatFirestoreErr(err)}`,
      });
    } finally {
      setBusy('idle');
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const check = await testFirestoreConnection();
      if (!active) return;
      if (!check.ok) {
        setConnStatus('offline');
        setFeedback({ type: 'error', message: check.error || 'Firestore connection failed.' });
        return;
      }
      setConnStatus('connected');
      try {
        const counts = await getFirestoreCollectionCounts();
        if (active) setRemoteCounts(counts);
      } catch (err) {
        if (active) {
          setFeedback({
            type: 'error',
            message: `Initial count check error: ${formatFirestoreErr(err)}`,
          });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSignIn = async () => {
    setBusy('auth');
    setFeedback(null);
    try {
      await signInWithGoogleForAdmin();
      setFeedback({
        type: 'success',
        message: 'Signed in with Google. Verified admin writes to Firestore are now unlocked.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? `Google sign-in failed: ${err.message}`
            : 'Google sign-in was cancelled or failed.',
      });
    } finally {
      setBusy('idle');
    }
  };

  const handleSignOut = async () => {
    setBusy('auth');
    try {
      await signOutFirebaseAdmin();
      setFeedback({ type: 'success', message: 'Signed out of Firebase Auth.' });
    } finally {
      setBusy('idle');
    }
  };

  const handleMigrate = async () => {
    setBusy('migrate');
    setFeedback(null);
    try {
      const result = await migrateCrimeDatabaseToFirestore({
        units,
        categories,
        sources,
        statistics: localStatistics,
      });
      setRemoteCounts(result.verifiedCounts);
      setFeedback({
        type: 'success',
        message: `Migration complete & verified: ${result.verifiedCounts.units} units, ${result.verifiedCounts.categories} categories, ${result.verifiedCounts.sources} sources, and ${result.verifiedCounts.statistics} crime statistic rows are now stored in Firestore. Your localStorage copy remains intact.`,
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      let friendly = raw;
      try {
        const parsed = JSON.parse(raw);
        friendly = parsed.error || raw;
      } catch {
        // Leave as plain text
      }
      setFeedback({
        type: 'error',
        message: `Migration failed: ${friendly}`,
      });
    } finally {
      setBusy('idle');
    }
  };

  const handleLoadRemote = async () => {
    setBusy('load');
    setFeedback(null);
    try {
      const rows = await fetchStatisticsFromFirestore();
      if (rows.length === 0) {
        setFeedback({
          type: 'error',
          message:
            'Firestore annual_crime_statistics collection is currently empty. Run migration first.',
        });
        return;
      }
      onLoadFromFirestore(rows);
      setFeedback({
        type: 'success',
        message: `Loaded ${rows.length} permanent records from Cloud Firestore.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? `Load failed: ${err.message}` : 'Failed to load from Firestore.',
      });
    } finally {
      setBusy('idle');
    }
  };

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {connStatus === 'offline' ? (
            <CloudOff className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          ) : (
            <Cloud className="w-5 h-5 text-civic-blue shrink-0 mt-0.5" />
          )}
          <div className="text-xs space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-civic-navy">Cloud Firestore Persistence</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                  connStatus === 'connected'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : connStatus === 'offline'
                    ? 'bg-red-50 text-red-800 border-red-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {connStatus === 'connected'
                  ? 'Connected'
                  : connStatus === 'offline'
                  ? 'Offline / Error'
                  : 'Checking...'}
              </span>
            </div>
            <p className="text-slate-500 font-mono text-[11px]">
              Project: <strong>{activeFirebaseProjectId}</strong> · DB:{' '}
              <span className="break-all">{activeFirestoreDatabaseId}</span>
            </p>
            {remoteCounts && (
              <p className="text-slate-600 text-[11px]">
                Firestore Docs: <strong>{remoteCounts.statistics}</strong> stats ·{' '}
                {remoteCounts.units} units · {remoteCounts.categories} categories ·{' '}
                {remoteCounts.sources} sources (localStorage kept intact)
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy !== 'idle'}
            onClick={refreshCounts}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy === 'refresh' ? 'animate-spin' : ''}`} />
            {busy === 'refresh' ? 'Checking...' : 'Check Counts'}
          </button>

          <button
            type="button"
            disabled={busy !== 'idle'}
            onClick={handleLoadRemote}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            {busy === 'load' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <DownloadCloud className="w-3.5 h-3.5" />
            )}
            Load from Firestore
          </button>

          {firebaseUser ? (
            <>
              <button
                type="button"
                disabled={busy !== 'idle'}
                onClick={handleMigrate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-civic-navy text-white hover:bg-civic-blue disabled:opacity-50 cursor-pointer"
              >
                {busy === 'migrate' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                Migrate {localStatistics.length} Records
              </button>
              <button
                type="button"
                disabled={busy !== 'idle'}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer"
                title={`Signed in as ${firebaseUser.email ?? 'admin'}`}
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy !== 'idle'}
              onClick={handleSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-civic-navy text-white hover:bg-civic-blue disabled:opacity-50 cursor-pointer"
            >
              {busy === 'auth' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogIn className="w-3.5 h-3.5" />
              )}
              Admin Sign In to Migrate
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-md px-3 py-2 text-xs flex items-start gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : feedback.type === 'info'
              ? 'bg-blue-50 border-blue-200 text-blue-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          )}
          {feedback.type === 'info' && (
            <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0 mt-0.5" />
          )}
          {feedback.type === 'error' && (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <span
            className={`leading-relaxed break-words ${
              feedback.type === 'error' ? 'font-mono text-[11px]' : ''
            }`}
          >
            {feedback.message}
          </span>
        </div>
      )}
    </div>
  );
}

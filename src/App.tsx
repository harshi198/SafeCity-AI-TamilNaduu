/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { AboutPage } from './pages/AboutPage';
import { LoginPage } from './pages/LoginPage';
import { PoliceDashboard } from './pages/PoliceDashboard';
import { CitizenDashboard } from './pages/CitizenDashboard';
import { CrimeAnalysisPage } from './pages/CrimeAnalysisPage';
import { WomenSafetyNavigation } from './pages/WomenSafetyNavigation';
import { CrimeReportingPage } from './pages/CrimeReportingPage';
import { ProfilePage } from './pages/ProfilePage';
import { CrimeDatabasePage } from './pages/CrimeDatabasePage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/police" element={<PoliceDashboard />} />
            <Route path="/citizen" element={<CitizenDashboard />} />
            <Route path="/analysis" element={<CrimeAnalysisPage />} />
            <Route path="/navigation" element={<WomenSafetyNavigation />} />
            <Route path="/report" element={<CrimeReportingPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/crime-database" element={<CrimeDatabasePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}

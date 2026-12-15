import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SAMPLE_DATA_META } from '../data/sampleData';

interface NavLinkItem {
  label: string;
  to: string;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks: NavLinkItem[] =
    user?.role === 'police'
      ? [
          { label: 'Police', to: '/police' },
          { label: 'Analysis', to: '/analysis' },
          { label: 'Database', to: '/crime-database' },
          { label: 'Navigation', to: '/navigation' },
          { label: 'Reports', to: '/report' },
          { label: 'Profile', to: '/profile' },
        ]
      : user?.role === 'citizen'
      ? [
          { label: 'Dashboard', to: '/citizen' },
          { label: 'Navigation', to: '/navigation' },
          { label: 'Report', to: '/report' },
          { label: 'Analysis', to: '/analysis' },
          { label: 'Database', to: '/crime-database' },
          { label: 'Profile', to: '/profile' },
        ]
      : [
          { label: 'Navigation', to: '/navigation' },
          { label: 'Analysis', to: '/analysis' },
          { label: 'Database', to: '/crime-database' },
          { label: 'Report', to: '/report' },
          { label: 'About', to: '/about' },
        ];

  const isActive = (path: string) => location.pathname === path;

  const handlePrimaryAction = () => {
    setMobileOpen(false);
    if (user) {
      logout();
      navigate('/');
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-zone Top Bar Contract */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-civic-navy whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-civic-blue focus-visible:outline-offset-4"
          >
            SafeCity AI
          </Link>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive(item.to)
                    ? 'border-civic-blue text-civic-navy'
                    : 'border-transparent hover:text-civic-navy hover:border-slate-300'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="hidden md:flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="px-4 py-2 text-sm font-medium rounded-md bg-civic-navy text-white hover:bg-civic-blue transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Sign Out' : 'Sign In'}
            </button>
          </div>

          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`block py-2 px-3 rounded-md text-sm font-medium ${
                  isActive(item.to)
                    ? 'bg-slate-100 text-civic-navy'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="w-full py-2.5 px-4 rounded-md text-sm font-medium bg-civic-navy text-white hover:bg-civic-blue cursor-pointer"
              >
                {user ? 'Sign Out' : 'Sign In'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Transparent Sample Data Notice (shown on interior app pages except official SCRB database) */}
      {location.pathname !== '/' && location.pathname !== '/crime-database' && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              <strong className="font-semibold">SAMPLE DATA</strong>
              <span className="mx-2" aria-hidden="true">·</span>
              Demonstration records for pilot districts only: Chennai, Chengalpattu, Tiruvallur, Kanchipuram, Vellore.
            </span>
            <span className="font-mono tabular-nums text-amber-800">
              Updated {SAMPLE_DATA_META.lastUpdated}
            </span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Civic Footer */}
      <footer className="bg-civic-navy text-slate-300 border-t border-slate-800 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <h2 className="font-display text-lg font-bold text-white">
              SafeCity AI – Tamil Nadu
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 max-w-md">
              Crime pattern analysis, district safety intelligence, and explainable women safety navigation built for a pilot cohort of five Tamil Nadu districts.
            </p>
            <p className="text-xs text-slate-400">
              Pilot scope: Chennai · Chengalpattu · Tiruvallur · Kanchipuram · Vellore. Other districts are not yet covered with detailed data.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-white">Platform</h3>
            <ul className="space-y-2 text-slate-300">
              <li><Link to="/navigation" className="hover:text-white transition-colors">Women Safety Navigation</Link></li>
              <li><Link to="/analysis" className="hover:text-white transition-colors">Crime Analysis</Link></li>
              <li><Link to="/crime-database" className="hover:text-white transition-colors">Crime Intelligence Database</Link></li>
              <li><Link to="/report" className="hover:text-white transition-colors">Report an Incident</Link></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About & Methodology</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-white">Emergency Numbers</h3>
            <ul className="space-y-1.5 font-mono tabular-nums text-slate-300">
              <li>Police: 100 / 112</li>
              <li>Women Helpline: 181</li>
              <li>Ambulance: 108</li>
              <li>Child Helpline: 1098</li>
            </ul>
            <p className="text-xs text-slate-400 pt-2">
              In immediate danger, always call emergency services directly.
            </p>
          </div>
        </div>
        <div className="border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <span>© 2026 SafeCity AI – Tamil Nadu Prototype · Demonstration Dataset</span>
            <span>Advisory decision-support interface · Scores do not guarantee personal safety</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

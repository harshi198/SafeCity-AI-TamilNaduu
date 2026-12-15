import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_DISTRICTS } from '../data/districts';
import { SupportedDistrict, UserRole } from '../types/safecity';

export function LoginPage() {
  const { login, registerCitizen, selectedDistrict } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<UserRole>('citizen');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState<SupportedDistrict>(selectedDistrict);
  const [emergencyContact, setEmergencyContact] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (!name.trim() || !email.trim()) {
        setError('Please enter your full name and email address.');
        return;
      }
      registerCitizen({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || '98XXXX0000',
        district,
        emergencyContact: emergencyContact.trim() || undefined,
      });
      navigate('/citizen');
      return;
    }

    login(role, {
      district,
      email: email.trim() || undefined,
      name: name.trim() || undefined,
    });
    navigate(role === 'police' ? '/police' : '/citizen');
  };

  const quickDemo = (demoRole: UserRole) => {
    login(demoRole, { district });
    navigate(demoRole === 'police' ? '/police' : '/citizen');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-5 space-y-5">
          <h1 className="font-display text-3xl font-bold text-civic-navy">
            Role-Based Access Portal
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Sign in to access either the Citizen Safety Portal or the Police Authority Operations Console. Authentication is simulated locally in this stage; the service layer is prepared for future Firebase Authentication integration.
          </p>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Quick Prototype Sign-In</p>
            <button
              type="button"
              onClick={() => quickDemo('citizen')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-civic-navy cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <User className="w-4 h-4 text-civic-blue" />
                Enter as Citizen (Demo)
              </span>
              <span className="text-xs text-slate-500">Dashboard & Reports</span>
            </button>
            <button
              type="button"
              onClick={() => quickDemo('police')}
              className="w-full flex items-center justify-between px-4 py-3 rounded-md bg-civic-navy hover:bg-civic-blue text-white text-sm font-medium cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Enter as Police Authority (Demo)
              </span>
              <span className="text-xs text-slate-200">Records & CCTV</span>
            </button>
          </div>
        </div>

        <div className="md:col-span-7 bg-white border border-slate-200 rounded-lg p-6 sm:p-8">
          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-civic-navy shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setRole('citizen');
                setError('');
              }}
              className={`flex-1 py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-civic-navy shadow-sm' : 'text-slate-600'
              }`}
            >
              Citizen Registration
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'login' && (
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">Account Role</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('citizen')}
                    className={`py-2.5 px-3 rounded-md border text-sm font-medium cursor-pointer ${
                      role === 'citizen'
                        ? 'border-civic-blue bg-blue-50 text-civic-navy'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Citizen
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('police')}
                    className={`py-2.5 px-3 rounded-md border text-sm font-medium cursor-pointer ${
                      role === 'police'
                        ? 'border-civic-blue bg-blue-50 text-civic-navy'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Police Authority
                  </button>
                </div>
              </div>
            )}

            {(mode === 'register' || role === 'citizen') && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700">
                  Full Name {mode === 'login' && <span className="text-slate-400">(optional for demo)</span>}
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={role === 'police' ? 'Inspector Name' : 'e.g., Priya Sundaram'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-2 focus:outline-civic-blue"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700">
                Email Address {mode === 'login' && <span className="text-slate-400">(optional for demo)</span>}
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  role === 'police'
                    ? 'officer@tnpolice.gov.example'
                    : 'citizen@example.com'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-2 focus:outline-civic-blue"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="auth-district" className="block text-sm font-medium text-slate-700">
                  Primary District
                </label>
                <select
                  id="auth-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value as SupportedDistrict)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-2 focus:outline-civic-blue"
                >
                  {SUPPORTED_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="auth-phone" className="block text-sm font-medium text-slate-700">
                  Phone Number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-2 focus:outline-civic-blue"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-emergency" className="block text-sm font-medium text-slate-700">
                  Emergency Contact (Optional)
                </label>
                <input
                  id="auth-emergency"
                  type="tel"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Trusted family member or friend"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-2 focus:outline-civic-blue"
                />
              </div>
            )}

            {error && (
              <p className="text-sm text-risk-high font-medium" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-md bg-civic-navy text-white text-sm font-semibold hover:bg-civic-blue transition-colors cursor-pointer"
            >
              {mode === 'login'
                ? `Continue to ${role === 'police' ? 'Police' : 'Citizen'} Dashboard`
                : 'Create Citizen Account (Demo)'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

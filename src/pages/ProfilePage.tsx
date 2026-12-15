import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { SUPPORTED_DISTRICTS } from '../data/districts';
import { SupportedDistrict } from '../types/safecity';

export function ProfilePage() {
  const { user, login, logout, updateProfile, selectedDistrict } = useApp();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [district, setDistrict] = useState<SupportedDistrict>(user?.district || selectedDistrict);
  const [emergencyContact, setEmergencyContact] = useState(user?.emergencyContact || '');
  const [savedMessage, setSavedMessage] = useState('');

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-civic-navy">
          No Active Session
        </h1>
        <p className="text-sm text-slate-600">
          Sign in as a Citizen or Police Authority to view and edit profile settings.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => login('citizen')}
            className="px-4 py-2 rounded-md border border-slate-300 bg-white text-sm font-medium text-civic-navy hover:bg-slate-50 cursor-pointer"
          >
            Citizen Demo
          </button>
          <button
            type="button"
            onClick={() => login('police')}
            className="px-4 py-2 rounded-md bg-civic-navy text-white text-sm font-medium hover:bg-civic-blue cursor-pointer"
          >
            Police Demo
          </button>
        </div>
      </div>
    );
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name, phone, district, emergencyContact });
    setSavedMessage('Profile preferences saved locally.');
    setTimeout(() => setSavedMessage(''), 3000);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <header className="border-b border-slate-200 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Account Role: {user.role === 'police' ? 'Police Authority' : 'Citizen'} · {user.id}
          </p>
          <h1 className="font-display text-3xl font-bold text-civic-navy mt-1">
            Profile & Settings
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/');
          }}
          className="px-4 py-2 rounded-md border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          Sign Out
        </button>
      </header>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="prof-name" className="text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="prof-email" className="text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="prof-email"
              type="email"
              disabled
              value={user.email}
              className="w-full px-3 py-2 text-sm border border-slate-200 bg-slate-50 rounded-md text-slate-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="prof-district" className="text-sm font-medium text-slate-700">
              Default Pilot District
            </label>
            <select
              id="prof-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value as SupportedDistrict)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {SUPPORTED_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="prof-phone" className="text-sm font-medium text-slate-700">
              Phone Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        {user.role === 'police' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 text-sm">
            <div>
              <p className="text-xs text-slate-500">Badge / Demo ID</p>
              <p className="font-mono text-civic-navy mt-0.5">{user.badgeNumber || 'TN-DEMO'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Assigned Desk</p>
              <p className="text-slate-800 mt-0.5">{user.stationName}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-1 pt-2 border-t border-slate-200">
            <label htmlFor="prof-emergency" className="text-sm font-medium text-slate-700">
              Trusted Emergency Contact
            </label>
            <input
              id="prof-emergency"
              type="tel"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="Family member or trusted contact"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        )}

        <div className="flex items-center justify-between pt-3">
          <span className="text-xs font-medium text-risk-low">{savedMessage}</span>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-md bg-civic-navy text-white text-sm font-medium hover:bg-civic-blue cursor-pointer"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}

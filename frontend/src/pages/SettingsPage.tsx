import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldAlert, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../api/client';

export function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [specialization, setSpecialization] = useState(user?.specialization ?? '');
  const [licenseNumber, setLicenseNumber] = useState(user?.licenseNumber ?? '');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedBanner(false);
    setSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        specialization: specialization.trim() || null,
        licenseNumber: licenseNumber.trim() || null,
      });
      setSavedBanner(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your physician profile and review clinical AI safety boundaries.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-teal-600" />
          <h2 className="text-base font-bold text-slate-900">Physician Profile</h2>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {savedBanner && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Profile settings saved.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
              <input
                type="email"
                disabled
                value={user?.email ?? ''}
                className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Role</label>
              <input
                type="text"
                disabled
                value={user?.role ?? ''}
                className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Specialization
              </label>
              <input
                type="text"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="e.g., Internal Medicine"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Medical License Number
              </label>
              <input
                type="text"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                placeholder="e.g., MED-DEMO-402"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
          <ShieldAlert className="h-5 w-5 text-amber-700" />
          <span>Clinical Governance &amp; Portfolio Disclaimer</span>
        </div>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-amber-900">
          <li>
            <strong>Clinical Support Only:</strong> The AI assistant retrieves recorded facts, highlights out-of-range lab values, and surfaces longitudinal trends, but never confirms diagnoses or recommends prescriptions/dosage changes.
          </li>
          <li>
            <strong>Strict Patient Isolation:</strong> All PostgreSQL queries and pgvector similarity searches filter strictly by selected patient ID and authorized physician ownership.
          </li>
          <li>
            <strong>Synthetic Portfolio Data:</strong> This application is designed for portfolio demonstration using fictional patients and synthetic medical reports only.
          </li>
        </ul>
      </div>
    </div>
  );
}

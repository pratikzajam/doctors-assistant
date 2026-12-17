import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Plus, Search, Trash2, UserPlus, Users } from 'lucide-react';
import { patientsApi } from '../api/patients.api';
import { getApiErrorMessage } from '../api/client';
import { Patient } from '../types';
import { PatientFormModal } from '../components/patients/PatientFormModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

function calculateAge(dob: string): number {
  const birth = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age;
}

export function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [patientToDelete, setPatientToDelete] = useState<Patient | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPatients = useCallback(async (query?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await patientsApi.list(query);
      setPatients(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load patients'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadPatients(searchTerm);
  };

  const handleConfirmDelete = async () => {
    if (!patientToDelete) return;
    setDeleting(true);
    setError(null);
    try {
      await patientsApi.remove(patientToDelete.id);
      setPatients((prev) => prev.filter((p) => p.id !== patientToDelete.id));
      setPatientToDelete(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete patient'));
      setPatientToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patients</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage registered patients, medical histories, and clinical consultations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700"
        >
          <UserPlus className="h-4 w-4" />
          Register Patient
        </button>
      </div>

      <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by patient name or Patient ID (e.g., PAT-1001)..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Search
        </button>
        {searchTerm && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              loadPatients('');
            }}
            className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100"
          >
            Clear
          </button>
        )}
      </form>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
        </div>
      ) : patients.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No patients found</h2>
          <p className="mt-1 text-sm text-slate-500">
            {searchTerm
              ? 'No patients matched your search query.'
              : 'Register your first fictional patient to start recording consultations.'}
          </p>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Register Patient
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {patients.map((patient) => (
            <div
              key={patient.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700">
                      {patient.patientCode}
                    </span>
                    <h2 className="mt-2 text-lg font-bold text-slate-900">{patient.fullName}</h2>
                    <p className="text-xs text-slate-500">
                      {calculateAge(patient.dateOfBirth)} yrs • {patient.gender}
                      {patient.bloodGroup ? ` • Blood: ${patient.bloodGroup}` : ''}
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  <p>Phone: {patient.phone}</p>
                  {patient.email && <p>Email: {patient.email}</p>}
                </div>

                {(patient.knownAllergies.length > 0 || patient.existingConditions.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {patient.knownAllergies.map((allergy) => (
                      <span
                        key={allergy}
                        className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700"
                      >
                        Allergy: {allergy}
                      </span>
                    ))}
                    {patient.existingConditions.map((cond) => (
                      <span
                        key={cond}
                        className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"
                      >
                        {cond}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-400">
                  Added {new Date(patient.createdAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Delete ${patient.fullName}`}
                    title="Delete patient"
                    onClick={() => setPatientToDelete(patient)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/60 px-2.5 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                  <Link
                    to={`/patients/${patient.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Open Profile
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <PatientFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={() => loadPatients(searchTerm)}
      />

      <ConfirmDialog
        isOpen={Boolean(patientToDelete)}
        title={`Delete ${patientToDelete?.fullName ?? 'patient'}?`}
        description="This permanently removes the patient record along with all consultations, uploaded medical documents, observations, and AI assistant conversations. This action cannot be undone."
        confirmLabel="Delete Patient"
        loading={deleting}
        onCancel={() => {
          if (!deleting) setPatientToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { AlertCircle, Bot } from 'lucide-react';
import { patientsApi } from '../api/patients.api';
import { getApiErrorMessage } from '../api/client';
import { Patient } from '../types';
import { ClinicalAssistantPanel } from '../components/ai/ClinicalAssistantPanel';

export function AiAssistantPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    patientsApi
      .list()
      .then((list) => {
        setPatients(list);
        if (list.length > 0) {
          setSelectedPatientId(list[0].id);
        }
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load patients')))
      .finally(() => setLoading(false));
  }, []);

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Clinical Assistant</h1>
          <p className="mt-1 text-sm text-slate-600">
            Select a patient to query consultations, structured lab values, and medical documents.
          </p>
        </div>

        {patients.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="patient-select" className="text-xs font-semibold text-slate-600">
              Patient Context:
            </label>
            <select
              id="patient-select"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.patientCode})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
        </div>
      ) : !selectedPatient ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Bot className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No patients available</h2>
          <p className="mt-1 text-sm text-slate-500">
            Register a patient first to start a patient-scoped AI clinical support session.
          </p>
        </div>
      ) : (
        <ClinicalAssistantPanel key={selectedPatient.id} patient={selectedPatient} />
      )}
    </div>
  );
}

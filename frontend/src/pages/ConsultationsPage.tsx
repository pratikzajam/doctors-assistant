import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarClock, Plus, Search } from 'lucide-react';
import { consultationsApi } from '../api/consultations.api';
import { patientsApi } from '../api/patients.api';
import { getApiErrorMessage } from '../api/client';
import { Consultation, Patient } from '../types';
import { ConsultationCard } from '../components/consultations/ConsultationCard';
import { ConsultationFormModal } from '../components/consultations/ConsultationFormModal';

export function ConsultationsPage() {
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingConsultation, setEditingConsultation] = useState<Consultation | null>(null);

  const loadData = useCallback(async (patientId?: string, q?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [consultationList, patientList] = await Promise.all([
        consultationsApi.list({
          patientId: patientId || undefined,
          q: q?.trim() || undefined,
        }),
        patientsApi.list(),
      ]);
      setConsultations(consultationList);
      setPatients(patientList);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load consultations'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData(selectedPatientId, searchTerm);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Consultations</h1>
          <p className="mt-1 text-sm text-slate-600">
            Chronological visit history across your patients (latest visits first).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingConsultation(null);
            setModalOpen(true);
          }}
          disabled={patients.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          New Consultation
        </button>
      </div>

      <form onSubmit={handleFilterSubmit} className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search chief complaints, notes, or patient..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          />
        </div>

        <select
          value={selectedPatientId}
          onChange={(e) => {
            const nextId = e.target.value;
            setSelectedPatientId(nextId);
            loadData(nextId, searchTerm);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="">All patients</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.fullName} ({p.patientCode})
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Filter
        </button>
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
      ) : consultations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CalendarClock className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No consultations found</h2>
          <p className="mt-1 text-sm text-slate-500">
            {patients.length === 0
              ? 'Register a patient first before recording a consultation.'
              : 'Record a consultation to start building clinical history.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {consultations.map((c) => (
            <ConsultationCard
              key={c.id}
              consultation={c}
              showPatientLink
              onEdit={(item) => {
                setEditingConsultation(item);
                setModalOpen(true);
              }}
              onDeleted={() => loadData(selectedPatientId, searchTerm)}
              onUpdated={() => loadData(selectedPatientId, searchTerm)}
            />
          ))}
        </div>
      )}

      <ConsultationFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingConsultation(null);
        }}
        patients={patients}
        existingConsultation={editingConsultation}
        onSaved={() => loadData(selectedPatientId, searchTerm)}
      />
    </div>
  );
}

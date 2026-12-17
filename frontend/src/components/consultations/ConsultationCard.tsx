import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Edit3,
  Pill,
  Plus,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { consultationsApi } from '../../api/consultations.api';
import { getApiErrorMessage } from '../../api/client';
import { Consultation, FindingCategory, FindingSeverity } from '../../types';

interface ConsultationCardProps {
  consultation: Consultation;
  showPatientLink?: boolean;
  onEdit: (consultation: Consultation) => void;
  onDeleted: (consultationId: string) => void;
  onUpdated: () => void;
}

const severityBadge: Record<FindingSeverity, string> = {
  NORMAL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MILD: 'bg-amber-50 text-amber-700 border-amber-200',
  MODERATE: 'bg-orange-50 text-orange-700 border-orange-200',
  SEVERE: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function ConsultationCard({
  consultation,
  showPatientLink = false,
  onEdit,
  onDeleted,
  onUpdated,
}: ConsultationCardProps) {
  const [addingFinding, setAddingFinding] = useState(false);
  const [category, setCategory] = useState<FindingCategory>('PHYSICAL_EXAM');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<FindingSeverity | ''>('');
  const [savingFinding, setSavingFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDeleteConsultation = async () => {
    if (!window.confirm('Delete this consultation record?')) return;
    try {
      await consultationsApi.remove(consultation.id);
      onDeleted(consultation.id);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete consultation'));
    }
  };

  const handleAddFinding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavingFinding(true);
    try {
      await consultationsApi.addFinding(consultation.id, {
        category,
        title,
        description,
        severity: severity || null,
      });
      setTitle('');
      setDescription('');
      setSeverity('');
      setAddingFinding(false);
      onUpdated();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to add clinical finding'));
    } finally {
      setSavingFinding(false);
    }
  };

  const handleDeleteFinding = async (findingId: string) => {
    try {
      await consultationsApi.deleteFinding(consultation.id, findingId);
      onUpdated();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete clinical finding'));
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium text-teal-700">
              <Calendar className="h-3.5 w-3.5" />
              {new Date(consultation.consultationDate).toLocaleString()}
            </span>
            {showPatientLink && consultation.patient && (
              <>
                <span>•</span>
                <Link
                  to={`/patients/${consultation.patient.id}`}
                  className="font-semibold text-slate-800 hover:text-teal-700 hover:underline"
                >
                  {consultation.patient.fullName} ({consultation.patient.patientCode})
                </Link>
              </>
            )}
            {consultation.followUpDate && (
              <>
                <span>•</span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                  Follow-up: {new Date(consultation.followUpDate).toLocaleDateString()}
                </span>
              </>
            )}
          </div>
          <h3 className="mt-1.5 text-base font-bold text-slate-900">
            {consultation.chiefComplaint}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEdit(consultation)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={handleDeleteConsultation}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
      )}

      <div className="mt-4 space-y-3 text-sm">
        {consultation.symptoms.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Symptoms:
            </span>
            {consultation.symptoms.map((s) => (
              <span
                key={s}
                className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800"
              >
                {s}
              </span>
            ))}
          </div>
        )}

        {consultation.diagnoses.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Diagnoses:
            </span>
            {consultation.diagnoses.map((d) => (
              <span
                key={d}
                className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800"
              >
                {d}
              </span>
            ))}
          </div>
        )}

        {consultation.doctorsNotes && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
            <span className="mb-1 block font-semibold text-slate-500">Doctor&apos;s Notes</span>
            {consultation.doctorsNotes}
          </div>
        )}

        {consultation.prescribedMedications && consultation.prescribedMedications.length > 0 && (
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Pill className="h-3.5 w-3.5 text-teal-600" />
              Prescribed Medications
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {consultation.prescribedMedications.map((med, i) => (
                <div
                  key={`${med.name}-${i}`}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-slate-900">{med.name}</p>
                  <p className="text-slate-600">
                    {[med.dosage, med.frequency, med.duration].filter(Boolean).join(' • ') ||
                      'Dosage details not specified'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Clinical Findings */}
        <div className="border-t border-slate-100 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
              Clinical Findings ({consultation.clinicalFindings?.length ?? 0})
            </p>
            <button
              type="button"
              onClick={() => setAddingFinding((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              {addingFinding ? 'Close' : 'Add Finding'}
            </button>
          </div>

          {addingFinding && (
            <form
              onSubmit={handleAddFinding}
              className="mb-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FindingCategory)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="VITAL_SIGN">Vital Sign</option>
                  <option value="PHYSICAL_EXAM">Physical Exam</option>
                  <option value="LAB_NOTE">Lab Note</option>
                  <option value="OTHER">Other</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Title (e.g., Blood Pressure)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as FindingSeverity | '')}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">Severity (optional)</option>
                  <option value="NORMAL">Normal</option>
                  <option value="MILD">Mild</option>
                  <option value="MODERATE">Moderate</option>
                  <option value="SEVERE">Severe</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Finding observation details..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={savingFinding}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {savingFinding ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          )}

          {consultation.clinicalFindings && consultation.clinicalFindings.length > 0 && (
            <div className="space-y-1.5">
              {consultation.clinicalFindings.map((f) => (
                <div
                  key={f.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{f.title}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {f.category.replace(/_/g, ' ')}
                      </span>
                      {f.severity && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${severityBadge[f.severity]}`}
                        >
                          {f.severity}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-slate-600">{f.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteFinding(f.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete finding"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

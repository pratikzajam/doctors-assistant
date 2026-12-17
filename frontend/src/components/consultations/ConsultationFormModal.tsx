import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, Plus, Trash2, X } from 'lucide-react';
import {
  consultationsApi,
  CreateClinicalFindingPayload,
} from '../../api/consultations.api';
import { getApiErrorMessage } from '../../api/client';
import {
  Consultation,
  FindingCategory,
  FindingSeverity,
  Patient,
  PrescribedMedication,
} from '../../types';
import { TagInput } from '../common/TagInput';

interface ConsultationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (consultation: Consultation) => void;
  patientId?: string;
  patients?: Patient[];
  existingConsultation?: Consultation | null;
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
  }
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

const EMPTY_PATIENTS: Patient[] = [];

export function ConsultationFormModal({
  isOpen,
  onClose,
  onSaved,
  patientId,
  patients = EMPTY_PATIENTS,
  existingConsultation,
}: ConsultationFormModalProps) {
  const isEdit = Boolean(existingConsultation);

  const [selectedPatientId, setSelectedPatientId] = useState(patientId ?? '');
  const [consultationDate, setConsultationDate] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [doctorsNotes, setDoctorsNotes] = useState('');
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [medications, setMedications] = useState<PrescribedMedication[]>([]);
  const [findings, setFindings] = useState<CreateClinicalFindingPayload[]>([]);
  const [followUpDate, setFollowUpDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (existingConsultation) {
      setSelectedPatientId(existingConsultation.patientId);
      setConsultationDate(toDatetimeLocalValue(existingConsultation.consultationDate));
      setChiefComplaint(existingConsultation.chiefComplaint);
      setSymptoms(existingConsultation.symptoms ?? []);
      setDoctorsNotes(existingConsultation.doctorsNotes ?? '');
      setDiagnoses(existingConsultation.diagnoses ?? []);
      setMedications(existingConsultation.prescribedMedications ?? []);
      setFindings([]);
      setFollowUpDate(
        existingConsultation.followUpDate ? existingConsultation.followUpDate.slice(0, 10) : '',
      );
    } else {
      setSelectedPatientId(patientId ?? patients[0]?.id ?? '');
      setConsultationDate(toDatetimeLocalValue());
      setChiefComplaint('');
      setSymptoms([]);
      setDoctorsNotes('');
      setDiagnoses([]);
      setMedications([]);
      setFindings([]);
      setFollowUpDate('');
    }
  }, [isOpen, existingConsultation, patientId]);

  useEffect(() => {
    if (isOpen && !existingConsultation && !patientId && !selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [isOpen, existingConsultation, patientId, selectedPatientId, patients]);

  if (!isOpen) return null;

  const addMedicationRow = () => {
    setMedications([...medications, { name: '', dosage: '', frequency: '', duration: '' }]);
  };

  const updateMedicationRow = (
    idx: number,
    field: keyof PrescribedMedication,
    value: string,
  ) => {
    setMedications(
      medications.map((m, i) => (i === idx ? { ...m, [field]: value } : m)),
    );
  };

  const removeMedicationRow = (idx: number) => {
    setMedications(medications.filter((_, i) => i !== idx));
  };

  const addFindingRow = () => {
    setFindings([
      ...findings,
      {
        category: 'PHYSICAL_EXAM',
        title: '',
        description: '',
        severity: null,
      },
    ]);
  };

  const updateFindingRow = <K extends keyof CreateClinicalFindingPayload>(
    idx: number,
    field: K,
    value: CreateClinicalFindingPayload[K],
  ) => {
    setFindings(findings.map((f, i) => (i === idx ? { ...f, [field]: value } : f)));
  };

  const removeFindingRow = (idx: number) => {
    setFindings(findings.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedPatientId) {
      setError('Please select a patient');
      return;
    }

    const cleanedMedications = medications
      .filter((m) => m.name.trim().length > 0)
      .map((m) => ({
        name: m.name.trim(),
        dosage: m.dosage?.trim() || undefined,
        frequency: m.frequency?.trim() || undefined,
        duration: m.duration?.trim() || undefined,
        notes: m.notes?.trim() || undefined,
      }));

    const cleanedFindings = findings
      .filter((f) => f.title.trim().length > 0 && f.description.trim().length > 0)
      .map((f) => ({
        ...f,
        title: f.title.trim(),
        description: f.description.trim(),
      }));

    setSubmitting(true);
    try {
      const isoConsultationDate = new Date(consultationDate).toISOString();
      const isoFollowUp = followUpDate ? new Date(`${followUpDate}T09:00:00`).toISOString() : null;

      let saved: Consultation;
      if (isEdit && existingConsultation) {
        saved = await consultationsApi.update(existingConsultation.id, {
          consultationDate: isoConsultationDate,
          chiefComplaint,
          symptoms,
          doctorsNotes,
          diagnoses,
          prescribedMedications: cleanedMedications,
          followUpDate: isoFollowUp,
        });
      } else {
        saved = await consultationsApi.create({
          patientId: selectedPatientId,
          consultationDate: isoConsultationDate,
          chiefComplaint,
          symptoms,
          doctorsNotes: doctorsNotes.trim() || undefined,
          diagnoses,
          prescribedMedications: cleanedMedications,
          followUpDate: isoFollowUp,
          clinicalFindings: cleanedFindings,
        });
      }
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save consultation'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            {isEdit ? 'Edit Consultation' : 'Record New Consultation'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!patientId && !isEdit && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700">Patient *</label>
                <select
                  required
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                >
                  <option value="">Select a patient...</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.patientCode})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Consultation Date &amp; Time *
              </label>
              <input
                type="datetime-local"
                required
                value={consultationDate}
                onChange={(e) => setConsultationDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Follow-up Date (optional)
              </label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Chief Complaint *
            </label>
            <input
              type="text"
              required
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g., Persistent morning headaches and elevated fasting glucose"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            />
          </div>

          <TagInput
            label="Symptoms"
            values={symptoms}
            onChange={setSymptoms}
            placeholder="e.g., Headache, Fatigue, Blurred vision"
            badgeColor="amber"
          />

          <TagInput
            label="Diagnoses (entered by doctor)"
            values={diagnoses}
            onChange={setDiagnoses}
            placeholder="e.g., Essential hypertension, Type 2 Diabetes Mellitus"
            badgeColor="teal"
          />

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Doctor&apos;s Clinical Notes
            </label>
            <textarea
              rows={3}
              value={doctorsNotes}
              onChange={(e) => setDoctorsNotes(e.target.value)}
              placeholder="Clinical assessment, patient history context, examination summary..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            />
          </div>

          {/* Prescribed Medications */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">Prescribed Medications</h3>
              <button
                type="button"
                onClick={addMedicationRow}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Medication
              </button>
            </div>
            {medications.length === 0 ? (
              <p className="text-xs text-slate-500">No medications added.</p>
            ) : (
              <div className="space-y-2.5">
                {medications.map((med, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      placeholder="Medication name *"
                      value={med.name}
                      onChange={(e) => updateMedicationRow(idx, 'name', e.target.value)}
                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-4"
                    />
                    <input
                      type="text"
                      placeholder="Dosage (500 mg)"
                      value={med.dosage ?? ''}
                      onChange={(e) => updateMedicationRow(idx, 'dosage', e.target.value)}
                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-2"
                    />
                    <input
                      type="text"
                      placeholder="Frequency (BID)"
                      value={med.frequency ?? ''}
                      onChange={(e) => updateMedicationRow(idx, 'frequency', e.target.value)}
                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-3"
                    />
                    <input
                      type="text"
                      placeholder="Duration (30 days)"
                      value={med.duration ?? ''}
                      onChange={(e) => updateMedicationRow(idx, 'duration', e.target.value)}
                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-2"
                    />
                    <button
                      type="button"
                      onClick={() => removeMedicationRow(idx)}
                      className="flex items-center justify-center rounded p-1.5 text-rose-600 hover:bg-rose-50 sm:col-span-1"
                      aria-label="Remove medication"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Initial Clinical Findings (only on create; existing consultations manage findings inline) */}
          {!isEdit && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-800">
                  Clinical Findings (optional)
                </h3>
                <button
                  type="button"
                  onClick={addFindingRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Finding
                </button>
              </div>
              {findings.length === 0 ? (
                <p className="text-xs text-slate-500">
                  You can add findings now or directly on the consultation card later.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {findings.map((f, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                        <select
                          value={f.category}
                          onChange={(e) =>
                            updateFindingRow(idx, 'category', e.target.value as FindingCategory)
                          }
                          className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-3"
                        >
                          <option value="VITAL_SIGN">Vital Sign</option>
                          <option value="PHYSICAL_EXAM">Physical Exam</option>
                          <option value="LAB_NOTE">Lab Note</option>
                          <option value="OTHER">Other</option>
                        </select>
                        <input
                          type="text"
                          placeholder="Finding title (e.g., Blood Pressure)"
                          value={f.title}
                          onChange={(e) => updateFindingRow(idx, 'title', e.target.value)}
                          className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-5"
                        />
                        <select
                          value={f.severity ?? ''}
                          onChange={(e) =>
                            updateFindingRow(
                              idx,
                              'severity',
                              (e.target.value || null) as FindingSeverity | null,
                            )
                          }
                          className="rounded border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-3"
                        >
                          <option value="">Severity (optional)</option>
                          <option value="NORMAL">Normal</option>
                          <option value="MILD">Mild</option>
                          <option value="MODERATE">Moderate</option>
                          <option value="SEVERE">Severe</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removeFindingRow(idx)}
                          className="flex items-center justify-center rounded p-1.5 text-rose-600 hover:bg-rose-50 sm:col-span-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Details (e.g., 142/90 mmHg seated, left arm)"
                        value={f.description}
                        onChange={(e) => updateFindingRow(idx, 'description', e.target.value)}
                        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Consultation'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

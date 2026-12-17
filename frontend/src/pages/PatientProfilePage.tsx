import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Bot,
  CalendarClock,
  Edit3,
  FileText,
  History,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { patientsApi } from '../api/patients.api';
import { getApiErrorMessage } from '../api/client';
import { Consultation, MedicalDocument, PatientHistoryResponse } from '../types';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { PatientFormModal } from '../components/patients/PatientFormModal';
import { ConsultationFormModal } from '../components/consultations/ConsultationFormModal';
import { ConsultationCard } from '../components/consultations/ConsultationCard';
import { DocumentUploadModal } from '../components/documents/DocumentUploadModal';
import { DocumentReviewDrawer } from '../components/documents/DocumentReviewDrawer';
import { DocumentList } from '../components/documents/DocumentList';
import { ObservationsPanel } from '../components/observations/ObservationsPanel';
import { ClinicalAssistantPanel } from '../components/ai/ClinicalAssistantPanel';

type ProfileTab = 'timeline' | 'consultations' | 'documents' | 'observations' | 'ai';

export function PatientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [history, setHistory] = useState<PatientHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('consultations');

  const [editPatientOpen, setEditPatientOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingPatient, setDeletingPatient] = useState(false);
  const [consultationModalOpen, setConsultationModalOpen] = useState(false);
  const [editingConsultation, setEditingConsultation] = useState<Consultation | null>(null);
  const [uploadDocOpen, setUploadDocOpen] = useState(false);
  const [reviewingDoc, setReviewingDoc] = useState<MedicalDocument | null>(null);

  const loadHistory = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await patientsApi.getHistory(id);
      setHistory(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load patient profile'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
      </div>
    );
  }

  if (error || !history) {
    return (
      <div className="space-y-4">
        <Link
          to="/patients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Patients
        </Link>
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error || 'Patient not found'}</span>
        </div>
      </div>
    );
  }

  const { patient, consultations, timeline } = history;

  const tabs: Array<{ id: ProfileTab; label: string; icon: typeof History; count?: number }> = [
    { id: 'consultations', label: 'Consultations', icon: CalendarClock, count: consultations.length },
    { id: 'timeline', label: 'History Timeline', icon: History, count: timeline.length },
    { id: 'documents', label: 'Documents', icon: FileText, count: history.documents.length },
    { id: 'observations', label: 'Observations', icon: Activity, count: history.observations.length },
    { id: 'ai', label: 'AI Assistant', icon: Bot },
  ];

  const handleDeletePatient = async () => {
    if (!id) return;
    setDeletingPatient(true);
    setDeleteError(null);
    try {
      await patientsApi.remove(id);
      navigate('/patients', { replace: true });
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Failed to delete patient'));
      setDeleteConfirmOpen(false);
    } finally {
      setDeletingPatient(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/patients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Patients
        </Link>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditPatientOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Edit3 className="h-4 w-4" />
            Edit Patient
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteConfirmOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" />
            Delete Patient
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingConsultation(null);
              setConsultationModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            New Consultation
          </button>
        </div>
      </div>

      {deleteError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{deleteError}</span>
        </div>
      )}

      {/* Patient Demographics & Clinical Summary Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-md bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">
                {patient.patientCode}
              </span>
              {patient.bloodGroup && (
                <span className="rounded-md bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                  Blood Group: {patient.bloodGroup}
                </span>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">{patient.fullName}</h1>
            <p className="mt-0.5 text-sm text-slate-600">
              DOB: {patient.dateOfBirth.slice(0, 10)} • {patient.gender}
            </p>
          </div>

          <div className="space-y-1 text-sm text-slate-600">
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-slate-400" />
              {patient.phone}
            </p>
            {patient.email && (
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-400" />
                {patient.email}
              </p>
            )}
            {patient.address && (
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-slate-400" />
                {patient.address}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Known Allergies
            </p>
            {patient.knownAllergies.length === 0 ? (
              <p className="mt-1 text-sm text-slate-500">None recorded</p>
            ) : (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {patient.knownAllergies.map((a) => (
                  <span
                    key={a}
                    className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700"
                  >
                    {a}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Existing Conditions
            </p>
            {patient.existingConditions.length === 0 ? (
              <p className="mt-1 text-sm text-slate-500">None recorded</p>
            ) : (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {patient.existingConditions.map((c) => (
                  <span
                    key={c}
                    className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-2 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-teal-600 text-teal-700'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      isActive ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'consultations' && (
        <div className="space-y-4">
          {consultations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <CalendarClock className="mx-auto h-9 w-9 text-slate-400" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                No consultations recorded yet
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Add the first consultation for {patient.fullName}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingConsultation(null);
                  setConsultationModalOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />
                Record Consultation
              </button>
            </div>
          ) : (
            consultations.map((c) => (
              <ConsultationCard
                key={c.id}
                consultation={c}
                onEdit={(item) => {
                  setEditingConsultation(item);
                  setConsultationModalOpen(true);
                }}
                onDeleted={() => loadHistory()}
                onUpdated={() => loadHistory()}
              />
            ))
          )}
        </div>
      )}

      {activeTab === 'timeline' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Chronological Medical History (Latest First)
          </h2>
          {timeline.length === 0 ? (
            <p className="text-sm text-slate-500">No medical history events recorded yet.</p>
          ) : (
            <div className="relative space-y-6 border-l-2 border-slate-200 pl-6">
              {timeline.map((event) => (
                <div key={event.id} className="relative">
                  <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-teal-600" />
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-teal-700">{event.eventType}</span>
                    <span>•</span>
                    <span>{new Date(event.date).toLocaleString()}</span>
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{event.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-600">{event.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Uploaded Medical Documents ({history.documents.length})
            </h2>
            <button
              type="button"
              onClick={() => setUploadDocOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" />
              Upload Document
            </button>
          </div>

          {history.documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <FileText className="mx-auto h-9 w-9 text-slate-400" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No documents uploaded yet
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Upload PDF lab reports, prescriptions, or scans for {patient.fullName}.
              </p>
              <button
                type="button"
                onClick={() => setUploadDocOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />
                Upload First Document
              </button>
            </div>
          ) : (
            <DocumentList
              documents={history.documents}
              onSelectForReview={(doc) => setReviewingDoc(doc)}
              onRefresh={() => loadHistory()}
            />
          )}
        </div>
      )}

      {activeTab === 'observations' && (
        <ObservationsPanel patientId={patient.id} onDataChanged={() => loadHistory()} />
      )}

      {activeTab === 'ai' && <ClinicalAssistantPanel patient={patient} />}

      <PatientFormModal
        isOpen={editPatientOpen}
        onClose={() => setEditPatientOpen(false)}
        existingPatient={patient}
        onSaved={() => loadHistory()}
      />

      <ConsultationFormModal
        isOpen={consultationModalOpen}
        onClose={() => {
          setConsultationModalOpen(false);
          setEditingConsultation(null);
        }}
        patientId={patient.id}
        existingConsultation={editingConsultation}
        onSaved={() => loadHistory()}
      />

      <DocumentUploadModal
        isOpen={uploadDocOpen}
        onClose={() => setUploadDocOpen(false)}
        patientId={patient.id}
        consultations={consultations}
        onUploaded={(doc) => {
          loadHistory();
          setReviewingDoc(doc);
        }}
      />

      <DocumentReviewDrawer
        document={reviewingDoc}
        onClose={() => setReviewingDoc(null)}
        onUpdated={(updated) => {
          setReviewingDoc(updated);
          loadHistory();
        }}
      />

      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        title={`Delete ${patient.fullName}?`}
        description="This permanently removes the patient record along with all consultations, uploaded medical documents, observations, and AI assistant conversations. This action cannot be undone."
        confirmLabel="Delete Patient"
        loading={deletingPatient}
        onCancel={() => {
          if (!deletingPatient) setDeleteConfirmOpen(false);
        }}
        onConfirm={handleDeletePatient}
      />
    </div>
  );
}

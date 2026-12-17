import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, FileText, FileUp } from 'lucide-react';
import { documentsApi } from '../api/documents.api';
import { patientsApi } from '../api/patients.api';
import { consultationsApi } from '../api/consultations.api';
import { getApiErrorMessage } from '../api/client';
import {
  Consultation,
  DocumentProcessingStatus,
  DocumentType,
  MedicalDocument,
  Patient,
} from '../types';
import { DocumentUploadModal } from '../components/documents/DocumentUploadModal';
import { DocumentReviewDrawer } from '../components/documents/DocumentReviewDrawer';
import { DocumentList } from '../components/documents/DocumentList';

export function DocumentsPage() {
  const [documents, setDocuments] = useState<MedicalDocument[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [patientFilter, setPatientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<DocumentProcessingStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<DocumentType | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [reviewingDoc, setReviewingDoc] = useState<MedicalDocument | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docs, patientList, consultationList] = await Promise.all([
        documentsApi.list({
          patientId: patientFilter || undefined,
          status: statusFilter || undefined,
          type: typeFilter || undefined,
        }),
        patientsApi.list(),
        consultationsApi.list(),
      ]);
      setDocuments(docs);
      setPatients(patientList);
      setConsultations(consultationList);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load medical documents'));
    } finally {
      setLoading(false);
    }
  }, [patientFilter, statusFilter, typeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medical Documents</h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload reports and prescriptions, review Gemini extractions, and verify flagged fields.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          disabled={patients.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FileUp className="h-4 w-4" />
          Upload Document
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={patientFilter}
          onChange={(e) => setPatientFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="">All patients</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.fullName} ({p.patientCode})
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as DocumentProcessingStatus | '')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="NEEDS_REVIEW">Needs Review</option>
          <option value="VERIFIED">Verified</option>
          <option value="PENDING">Pending</option>
          <option value="FAILED">Failed</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as DocumentType | '')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="">All types</option>
          <option value="BLOOD_TEST">Blood Test</option>
          <option value="PRESCRIPTION">Prescription</option>
          <option value="PDF_REPORT">PDF Report</option>
          <option value="IMAGING">Imaging</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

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
      ) : documents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            No medical documents found
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {patients.length === 0
              ? 'Register a patient first before uploading medical documents.'
              : 'Upload a PDF report, prescription, or blood test image to begin.'}
          </p>
        </div>
      ) : (
        <DocumentList
          documents={documents}
          showPatientLink
          onSelectForReview={(doc) => setReviewingDoc(doc)}
          onRefresh={loadData}
        />
      )}

      <DocumentUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        patients={patients}
        consultations={consultations}
        onUploaded={(doc) => {
          loadData();
          setReviewingDoc(doc);
        }}
      />

      <DocumentReviewDrawer
        document={reviewingDoc}
        onClose={() => setReviewingDoc(null)}
        onUpdated={(updated) => {
          setReviewingDoc(updated);
          loadData();
        }}
      />
    </div>
  );
}

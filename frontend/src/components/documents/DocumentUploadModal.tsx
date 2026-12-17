import React, { useEffect, useState } from 'react';
import { AlertCircle, FileUp, Loader2, X } from 'lucide-react';
import { documentsApi } from '../../api/documents.api';
import { getApiErrorMessage } from '../../api/client';
import {
  Consultation,
  DocumentType,
  MedicalDocument,
  Patient,
} from '../../types';

interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploaded: (doc: MedicalDocument) => void;
  patientId?: string;
  patients?: Patient[];
  consultations?: Consultation[];
}

// Keep multipart/form-data payload within Vercel Serverless Functions' 4.5 MB body limit.
const MAX_BYTES = 4_500_000;
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

const EMPTY_PATIENTS: Patient[] = [];
const EMPTY_CONSULTATIONS: Consultation[] = [];

export function DocumentUploadModal({
  isOpen,
  onClose,
  onUploaded,
  patientId,
  patients = EMPTY_PATIENTS,
  consultations = EMPTY_CONSULTATIONS,
}: DocumentUploadModalProps) {
  const [selectedPatientId, setSelectedPatientId] = useState(patientId ?? '');
  const [consultationId, setConsultationId] = useState('');
  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState<DocumentType>('BLOOD_TEST');
  const [reportDate, setReportDate] = useState('');
  const [autoProcess, setAutoProcess] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSelectedPatientId(patientId ?? patients[0]?.id ?? '');
    setConsultationId('');
    setTitle('');
    setDocumentType('BLOOD_TEST');
    setReportDate('');
    setAutoProcess(true);
    setFile(null);
  }, [isOpen, patientId]);

  useEffect(() => {
    if (isOpen && !patientId && !selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [isOpen, patientId, selectedPatientId, patients]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const chosen = e.target.files?.[0];
    if (!chosen) {
      setFile(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(chosen.type)) {
      setError('Only PDF, JPG, and PNG files are supported.');
      setFile(null);
      return;
    }
    if (chosen.size > MAX_BYTES) {
      setError(
        'File exceeds the 4.5 MB maximum upload limit. Please compress or split files larger than 4.5 MB.',
      );
      setFile(null);
      return;
    }
    setFile(chosen);
    if (!title.trim()) {
      setTitle(chosen.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedPatientId) {
      setError('Please select a patient.');
      return;
    }
    if (!file) {
      setError('Please select a PDF, JPG, or PNG file to upload.');
      return;
    }

    setUploading(true);
    try {
      const doc = await documentsApi.upload({
        file,
        patientId: selectedPatientId,
        consultationId: consultationId || undefined,
        title: title.trim() || undefined,
        documentType,
        reportDate: reportDate || undefined,
        autoProcess,
      });
      onUploaded(doc);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Document upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const filteredConsultations = consultations.filter(
    (c) => c.patientId === selectedPatientId,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Upload Medical Document</h2>
            <p className="text-xs text-slate-500">
              Stored securely in Supabase Storage &amp; analysed by Gemini AI (max 4.5 MB per file)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!patientId && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Patient *</label>
              <select
                required
                value={selectedPatientId}
                onChange={(e) => {
                  setSelectedPatientId(e.target.value);
                  setConsultationId('');
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Document Type *
              </label>
              <select
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value as DocumentType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="BLOOD_TEST">Blood Test Report</option>
                <option value="PRESCRIPTION">Medical Prescription</option>
                <option value="PDF_REPORT">PDF Clinical Report</option>
                <option value="IMAGING">Imaging / Scan Report</option>
                <option value="OTHER">Other Medical Document</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Report Date (optional)
              </label>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Complete Blood Count & HbA1c — Dec 2026"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          {filteredConsultations.length > 0 && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Link to Consultation (optional)
              </label>
              <select
                value={consultationId}
                onChange={(e) => setConsultationId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="">Not linked to a specific consultation</option>
                {filteredConsultations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {new Date(c.consultationDate).toLocaleDateString()} — {c.chiefComplaint}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              File (PDF, JPG, PNG — max 4.5 MB) *
            </label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition-colors hover:border-teal-500 hover:bg-teal-50/40">
              <FileUp className="h-7 w-7 text-teal-600" />
              <span className="mt-2 text-sm font-medium text-slate-700">
                {file ? file.name : 'Click to choose a medical report or prescription'}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                {file
                  ? `${
                      file.size >= 1_000_000
                        ? `${(file.size / 1_000_000).toFixed(2)} MB`
                        : `${(file.size / 1024).toFixed(1)} KB`
                    } • ${file.type}`
                  : 'Accepted formats: .pdf, .jpg, .jpeg, .png • Max size: 4.5 MB'}
              </span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <p className="mt-1.5 text-xs text-slate-500">
              Maximum upload size is 4.5 MB per document.
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={autoProcess}
              onChange={(e) => setAutoProcess(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
            />
            <span>Run Gemini multimodal extraction immediately after upload</span>
          </label>

          {uploading && (
            <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-900">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-teal-700" />
              <div>
                <p className="font-semibold">
                  {autoProcess
                    ? 'Uploading file & running Gemini multimodal extraction...'
                    : 'Uploading file to Supabase Storage...'}
                </p>
                <p className="text-[11px] text-teal-700">
                  Large PDFs or scans may take 15–45 seconds to extract and index.
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={uploading}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{uploading ? 'Uploading & Extracting...' : 'Upload Document'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

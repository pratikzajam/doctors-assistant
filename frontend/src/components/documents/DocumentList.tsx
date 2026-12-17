import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { documentsApi } from '../../api/documents.api';
import { getApiErrorMessage } from '../../api/client';
import { DocumentProcessingStatus, MedicalDocument } from '../../types';

interface DocumentListProps {
  documents: MedicalDocument[];
  showPatientLink?: boolean;
  onSelectForReview: (doc: MedicalDocument) => void;
  onRefresh: () => void;
}

const statusStyles: Record<DocumentProcessingStatus, string> = {
  PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
  PROCESSING: 'bg-sky-50 text-sky-700 border-sky-200',
  NEEDS_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function DocumentList({
  documents,
  showPatientLink = false,
  onSelectForReview,
  onRefresh,
}: DocumentListProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'open' | 'extract' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleOpenOriginal = async (docId: string) => {
    setError(null);
    setBusyId(docId);
    setBusyAction('open');
    try {
      const { signedUrl } = await documentsApi.getFileUrl(docId);
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to open original file'));
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  const handleProcess = async (docId: string) => {
    setError(null);
    setBusyId(docId);
    setBusyAction('extract');
    try {
      await documentsApi.process(docId);
      onRefresh();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Document processing failed'));
      onRefresh();
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  const handleDelete = async (docId: string) => {
    if (!window.confirm('Delete this medical document and its stored file?')) return;
    setError(null);
    setBusyId(docId);
    setBusyAction('delete');
    try {
      await documentsApi.remove(docId);
      onRefresh();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete document'));
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {documents.map((doc) => {
        const flagsCount = doc.uncertaintyFlags?.length ?? 0;
        const isBusy = busyId === doc.id;

        return (
          <div
            key={doc.id}
            className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-teal-600" />
                <h3 className="truncate text-sm font-bold text-slate-900">{doc.title}</h3>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusStyles[doc.processingStatus]}`}
                >
                  {doc.processingStatus === 'VERIFIED' && (
                    <CheckCircle2 className="mr-1 inline h-3 w-3" />
                  )}
                  {doc.processingStatus.replace(/_/g, ' ')}
                </span>
                {flagsCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    <AlertTriangle className="h-3 w-3" />
                    {flagsCount} Uncertain
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{doc.documentType.replace(/_/g, ' ')}</span>
                <span>•</span>
                <span>{doc.originalFileName}</span>
                <span>•</span>
                <span>{(doc.fileSizeBytes / 1024).toFixed(1)} KB</span>
                {doc.reportDate && (
                  <>
                    <span>•</span>
                    <span>Report Date: {doc.reportDate.slice(0, 10)}</span>
                  </>
                )}
                {showPatientLink && doc.patient && (
                  <>
                    <span>•</span>
                    <Link
                      to={`/patients/${doc.patient.id}`}
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      {doc.patient.fullName} ({doc.patient.patientCode})
                    </Link>
                  </>
                )}
              </div>

              {doc.structuredExtraction?.documentSummary && (
                <p className="line-clamp-2 text-xs text-slate-600">
                  {doc.structuredExtraction.documentSummary}
                </p>
              )}

              {doc.processingError && (
                <p className="text-xs text-rose-600">Error: {doc.processingError}</p>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleOpenOriginal(doc.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {isBusy && busyAction === 'open' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
                {isBusy && busyAction === 'open' ? 'Opening...' : 'Original'}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onSelectForReview(doc)}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
              >
                <Eye className="h-3.5 w-3.5" />
                Review
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleProcess(doc.id)}
                title="Run / Re-run Gemini Extraction"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isBusy && busyAction === 'extract' ? 'animate-spin' : ''}`}
                />
                {isBusy && busyAction === 'extract' ? 'Extracting...' : 'Extract'}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleDelete(doc.id)}
                className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                title="Delete document"
              >
                {isBusy && busyAction === 'delete' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

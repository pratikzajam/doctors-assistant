import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { documentsApi } from '../../api/documents.api';
import { getApiErrorMessage } from '../../api/client';
import {
  DocumentType,
  MedicalDocument,
  StructuredDocumentExtraction,
  UncertaintyFlag,
} from '../../types';

interface DocumentReviewDrawerProps {
  document: MedicalDocument | null;
  onClose: () => void;
  onUpdated: (doc: MedicalDocument) => void;
}

export function DocumentReviewDrawer({
  document,
  onClose,
  onUpdated,
}: DocumentReviewDrawerProps) {
  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState<DocumentType>('OTHER');
  const [reportDate, setReportDate] = useState('');
  const [rawExtractedText, setRawExtractedText] = useState('');
  const [documentSummary, setDocumentSummary] = useState('');
  const [uncertaintyFlags, setUncertaintyFlags] = useState<UncertaintyFlag[]>([]);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!document) return;
    setError(null);
    setTitle(document.title);
    setDocumentType(document.documentType);
    setReportDate(document.reportDate ? document.reportDate.slice(0, 10) : '');
    setRawExtractedText(document.rawExtractedText ?? '');
    setDocumentSummary(document.structuredExtraction?.documentSummary ?? '');
    setUncertaintyFlags(document.uncertaintyFlags ?? []);
    setSignedUrl(null);

    setLoadingUrl(true);
    documentsApi
      .getFileUrl(document.id)
      .then((res) => setSignedUrl(res.signedUrl))
      .catch(() => setSignedUrl(null))
      .finally(() => setLoadingUrl(false));
  }, [document]);

  if (!document) return null;

  const extraction: StructuredDocumentExtraction = document.structuredExtraction ?? {};

  const handleSave = async (status: 'VERIFIED' | 'NEEDS_REVIEW') => {
    setError(null);
    setSaving(true);
    try {
      const updated = await documentsApi.review(document.id, {
        title: title.trim() || document.title,
        documentType,
        reportDate: reportDate || null,
        rawExtractedText,
        structuredExtraction: {
          ...extraction,
          documentSummary,
        },
        uncertaintyFlags: status === 'VERIFIED' ? [] : uncertaintyFlags,
        processingStatus: status,
      });
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save review'));
    } finally {
      setSaving(false);
    }
  };

  const handleReprocess = async () => {
    setError(null);
    setReprocessing(true);
    try {
      const updated = await documentsApi.process(document.id);
      onUpdated(updated);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Re-processing failed'));
    } finally {
      setReprocessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50">
      <div className="flex h-full w-full max-w-5xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-teal-600" />
              <h2 className="truncate text-lg font-bold text-slate-900">
                Review Extracted Medical Document
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Original file: {document.originalFileName} • Status: {document.processingStatus}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReprocess}
              disabled={reprocessing || saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reprocessing ? 'animate-spin' : ''}`} />
              {reprocessing ? 'Extracting with Gemini...' : 'Re-run AI Extraction'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-2">
          {/* Left pane: Original File Preview */}
          <div className="flex flex-col border-b border-slate-200 bg-slate-50 p-4 lg:border-r lg:border-b-0">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Original Uploaded Document
              </span>
              {signedUrl && (
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  Open in new tab
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            {loadingUrl ? (
              <div className="flex flex-1 items-center justify-center py-12">
                <div className="h-7 w-7 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
              </div>
            ) : signedUrl ? (
              document.mimeType === 'application/pdf' ? (
                <iframe
                  title={document.title}
                  src={signedUrl}
                  className="h-[520px] w-full flex-1 rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <div className="flex flex-1 items-center justify-center overflow-auto rounded-lg border border-slate-200 bg-white p-2">
                  <img
                    src={signedUrl}
                    alt={document.title}
                    className="max-h-[540px] max-w-full object-contain"
                  />
                </div>
              )
            ) : (
              <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                Original preview unavailable (check Supabase Storage configuration).
              </div>
            )}
          </div>

          {/* Right pane: Extracted Content & Doctor Corrections */}
          <div className="space-y-4 overflow-y-auto p-6">
            {reprocessing && (
              <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-900">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-teal-700" />
                <span>
                  Re-running Gemini multimodal extraction and refreshing pgvector embeddings...
                </span>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}

            {document.processingError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <strong>Processing Error:</strong> {document.processingError}
              </div>
            )}

            {uncertaintyFlags.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                  <span>
                    AI Uncertainty Flags ({uncertaintyFlags.length}) — Doctor Verification Required
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-amber-900">
                  {uncertaintyFlags.map((flag, idx) => (
                    <li key={idx} className="rounded bg-white/70 px-2.5 py-1.5">
                      <strong>{flag.field}:</strong> {flag.reason}
                      {flag.originalSnippet && (
                        <span className="block text-[11px] text-amber-700">
                          Snippet: &ldquo;{flag.originalSnippet}&rdquo;
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-600">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Document Type
                </label>
                <select
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value as DocumentType)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="BLOOD_TEST">Blood Test</option>
                  <option value="PRESCRIPTION">Prescription</option>
                  <option value="PDF_REPORT">PDF Report</option>
                  <option value="IMAGING">Imaging</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Report Date
                </label>
                <input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Document Summary
              </label>
              <textarea
                rows={2}
                value={documentSummary}
                onChange={(e) => setDocumentSummary(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Original Extracted Text (Preserved &amp; Editable)
              </label>
              <textarea
                rows={7}
                value={rawExtractedText}
                onChange={(e) => setRawExtractedText(e.target.value)}
                placeholder="Extracted verbatim text will appear here..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs"
              />
            </div>

            {extraction.observations && extraction.observations.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-600">
                  Extracted Lab / Vital Values ({extraction.observations.length})
                </p>
                <div className="space-y-1.5">
                  {extraction.observations.map((obs, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        obs.uncertain
                          ? 'border-amber-300 bg-amber-50'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{obs.testName}</span>
                        <span className="font-mono font-semibold text-teal-800">
                          {obs.numericValue ?? obs.valueText ?? '—'} {obs.unit ?? ''}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-slate-500">
                        {obs.referenceRangeText && <span>Ref: {obs.referenceRangeText}</span>}
                        {obs.uncertain && (
                          <span className="font-semibold text-amber-800">
                            Uncertain: {obs.uncertaintyReason || 'Needs review'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {extraction.medications && extraction.medications.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-600">
                  Extracted Medications ({extraction.medications.length})
                </p>
                <div className="space-y-1.5">
                  {extraction.medications.map((med, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        med.uncertain
                          ? 'border-amber-300 bg-amber-50'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <span className="font-semibold text-slate-900">{med.name}</span>
                      <span className="ml-2 text-slate-600">
                        {[med.dosage, med.frequency, med.duration].filter(Boolean).join(' • ')}
                      </span>
                      {med.uncertain && (
                        <p className="mt-0.5 text-[11px] font-medium text-amber-800">
                          Flagged: {med.uncertaintyReason || 'Unclear handwriting'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            disabled={saving || reprocessing}
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saving || reprocessing}
            onClick={() => handleSave('NEEDS_REVIEW')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? 'Saving...' : 'Save Draft (Needs Review)'}
          </button>
          <button
            type="button"
            disabled={saving || reprocessing}
            onClick={() => handleSave('VERIFIED')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {saving ? 'Verifying & Indexing...' : 'Verify & Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

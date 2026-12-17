import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { observationsApi } from '../../api/observations.api';
import { getApiErrorMessage } from '../../api/client';
import { MedicalObservation, ObservationVerificationStatus } from '../../types';

interface ObservationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  patientId: string;
  existingObservation?: MedicalObservation | null;
}

export function ObservationFormModal({
  isOpen,
  onClose,
  onSaved,
  patientId,
  existingObservation,
}: ObservationFormModalProps) {
  const isEdit = Boolean(existingObservation);

  const [testName, setTestName] = useState('');
  const [numericValue, setNumericValue] = useState('');
  const [valueText, setValueText] = useState('');
  const [unit, setUnit] = useState('');
  const [refMin, setRefMin] = useState('');
  const [refMax, setRefMax] = useState('');
  const [refText, setRefText] = useState('');
  const [testDate, setTestDate] = useState('');
  const [verificationStatus, setVerificationStatus] =
    useState<ObservationVerificationStatus>('VERIFIED');
  const [uncertaintyReason, setUncertaintyReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (existingObservation) {
      setTestName(existingObservation.testName);
      setNumericValue(
        existingObservation.numericValue !== null && existingObservation.numericValue !== undefined
          ? String(existingObservation.numericValue)
          : '',
      );
      setValueText(existingObservation.valueText ?? '');
      setUnit(existingObservation.unit ?? '');
      setRefMin(
        existingObservation.referenceRangeMin !== null &&
          existingObservation.referenceRangeMin !== undefined
          ? String(existingObservation.referenceRangeMin)
          : '',
      );
      setRefMax(
        existingObservation.referenceRangeMax !== null &&
          existingObservation.referenceRangeMax !== undefined
          ? String(existingObservation.referenceRangeMax)
          : '',
      );
      setRefText(existingObservation.referenceRangeText ?? '');
      setTestDate(existingObservation.testDate.slice(0, 10));
      setVerificationStatus(
        existingObservation.verificationStatus === 'UNVERIFIED' ||
          existingObservation.verificationStatus === 'FLAGGED'
          ? 'CORRECTED'
          : existingObservation.verificationStatus,
      );
      setUncertaintyReason(existingObservation.uncertaintyReason ?? '');
    } else {
      setTestName('');
      setNumericValue('');
      setValueText('');
      setUnit('');
      setRefMin('');
      setRefMax('');
      setRefText('');
      setTestDate(new Date().toISOString().slice(0, 10));
      setVerificationStatus('VERIFIED');
      setUncertaintyReason('');
    }
  }, [isOpen, existingObservation]);

  if (!isOpen) return null;

  const parseOptionalNum = (val: string): number | null => {
    const t = val.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const parsedNumeric = parseOptionalNum(numericValue);
      const parsedMin = parseOptionalNum(refMin);
      const parsedMax = parseOptionalNum(refMax);
      const isoDate = new Date(`${testDate}T09:00:00Z`).toISOString();

      if (isEdit && existingObservation) {
        await observationsApi.update(existingObservation.id, {
          testName,
          numericValue: parsedNumeric,
          valueText: valueText.trim() || null,
          unit: unit.trim() || null,
          referenceRangeMin: parsedMin,
          referenceRangeMax: parsedMax,
          referenceRangeText: refText.trim() || null,
          testDate: isoDate,
          verificationStatus,
          uncertaintyReason: uncertaintyReason.trim() || null,
        });
      } else {
        await observationsApi.create({
          patientId,
          testName,
          numericValue: parsedNumeric,
          valueText: valueText.trim() || null,
          unit: unit.trim() || null,
          referenceRangeMin: parsedMin,
          referenceRangeMax: parsedMax,
          referenceRangeText: refText.trim() || null,
          testDate: isoDate,
          verificationStatus,
          uncertaintyReason: uncertaintyReason.trim() || null,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save observation'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            {isEdit ? 'Review & Correct Observation' : 'Add Medical Observation'}
          </h2>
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
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Test / Measurement Name *
              </label>
              <input
                type="text"
                required
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
                placeholder="e.g., HbA1c, Fasting Blood Glucose, Haemoglobin"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Numeric Value
              </label>
              <input
                type="number"
                step="any"
                value={numericValue}
                onChange={(e) => setNumericValue(e.target.value)}
                placeholder="e.g., 6.8"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Unit
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g., %, mg/dL, g/dL"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Display / Composite Text
              </label>
              <input
                type="text"
                value={valueText}
                onChange={(e) => setValueText(e.target.value)}
                placeholder="e.g., 138/88 (for BP)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Test Date *
              </label>
              <input
                type="date"
                required
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ref. Min
              </label>
              <input
                type="number"
                step="any"
                value={refMin}
                onChange={(e) => setRefMin(e.target.value)}
                placeholder="4.0"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Ref. Max
              </label>
              <input
                type="number"
                step="any"
                value={refMax}
                onChange={(e) => setRefMax(e.target.value)}
                placeholder="5.6"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Reference Range Text
              </label>
              <input
                type="text"
                value={refText}
                onChange={(e) => setRefText(e.target.value)}
                placeholder="e.g., 4.0 - 5.6 % (Normal)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Verification Status
              </label>
              <select
                value={verificationStatus}
                onChange={(e) =>
                  setVerificationStatus(e.target.value as ObservationVerificationStatus)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="VERIFIED">Verified</option>
                <option value="CORRECTED">Corrected by Doctor</option>
                <option value="FLAGGED">Flagged / Uncertain</option>
                <option value="UNVERIFIED">Unverified</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Uncertainty / Clinical Note (optional)
              </label>
              <input
                type="text"
                value={uncertaintyReason}
                onChange={(e) => setUncertaintyReason(e.target.value)}
                placeholder="Optional note on unit or handwriting correction"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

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
              <span>{submitting ? 'Saving...' : 'Save Observation'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

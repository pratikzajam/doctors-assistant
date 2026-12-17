import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { observationsApi } from '../../api/observations.api';
import { getApiErrorMessage } from '../../api/client';
import {
  MedicalObservation,
  ObservationTrendSeries,
  ObservationVerificationStatus,
} from '../../types';
import { ObservationFormModal } from './ObservationFormModal';

interface ObservationsPanelProps {
  patientId: string;
  onDataChanged?: () => void;
}

const verificationStyles: Record<ObservationVerificationStatus, string> = {
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CORRECTED: 'bg-sky-50 text-sky-700 border-sky-200',
  FLAGGED: 'bg-amber-50 text-amber-800 border-amber-300',
  UNVERIFIED: 'bg-slate-100 text-slate-700 border-slate-200',
};

function MiniSparkline({ points }: { points: Array<{ numericValue: number | null }> }) {
  const numericPoints = points
    .map((p) => p.numericValue)
    .filter((v): v is number => v !== null && v !== undefined);

  if (numericPoints.length < 2) return null;

  const min = Math.min(...numericPoints);
  const max = Math.max(...numericPoints);
  const span = max - min || 1;
  const width = 110;
  const height = 28;

  const coords = numericPoints
    .map((val, idx) => {
      const x = (idx / (numericPoints.length - 1)) * (width - 8) + 4;
      const y = height - 4 - ((val - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} className="overflow-visible text-teal-600">
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

export function ObservationsPanel({ patientId, onDataChanged }: ObservationsPanelProps) {
  const [observations, setObservations] = useState<MedicalObservation[]>([]);
  const [trends, setTrends] = useState<ObservationTrendSeries[]>([]);
  const [testFilter, setTestFilter] = useState('');
  const [abnormalOnly, setAbnormalOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ObservationVerificationStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingObs, setEditingObs] = useState<MedicalObservation | null>(null);

  const loadObservations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [obsList, trendList] = await Promise.all([
        observationsApi.list({
          patientId,
          testKey: testFilter.trim() || undefined,
          abnormalOnly,
          status: statusFilter || undefined,
        }),
        observationsApi.getPatientTrends(patientId),
      ]);
      setObservations(obsList);
      setTrends(trendList);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load structured observations'));
    } finally {
      setLoading(false);
    }
  }, [patientId, testFilter, abnormalOnly, statusFilter]);

  useEffect(() => {
    loadObservations();
  }, [loadObservations]);

  const handleQuickVerify = async (obs: MedicalObservation) => {
    try {
      await observationsApi.update(obs.id, { verificationStatus: 'VERIFIED' });
      await loadObservations();
      onDataChanged?.();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to verify observation'));
    }
  };

  const handleDelete = async (obsId: string) => {
    if (!window.confirm('Delete this medical observation?')) return;
    try {
      await observationsApi.remove(obsId);
      await loadObservations();
      onDataChanged?.();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete observation'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Structured Medical Observations (SQL Exact Values)
          </h2>
          <p className="text-xs text-slate-500">
            Queried directly from PostgreSQL with preserved units, reference ranges, and verification status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingObs(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          Add Observation
        </button>
      </div>

      {/* Longitudinal Trend Cards */}
      {trends.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {trends.slice(0, 6).map((series) => (
            <div
              key={series.normalizedKey}
              className={`rounded-xl border bg-white p-4 shadow-xs ${
                series.isLatestAbnormal ? 'border-rose-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {series.displayName}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {series.latestValue ?? series.latestValueText ?? '—'}{' '}
                    <span className="text-xs font-normal text-slate-500">{series.unit}</span>
                  </p>
                </div>
                <MiniSparkline points={series.points} />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>{new Date(series.latestDate).toLocaleDateString()}</span>
                <div className="flex items-center gap-2">
                  {series.delta !== null && series.delta !== 0 && (
                    <span className="inline-flex items-center gap-0.5 font-semibold text-slate-700">
                      {series.delta > 0 ? (
                        <TrendingUp className="h-3 w-3 text-rose-600" />
                      ) : (
                        <TrendingDown className="h-3 w-3 text-emerald-600" />
                      )}
                      {series.delta > 0 ? `+${series.delta}` : series.delta}
                    </span>
                  )}
                  {series.isLatestAbnormal && (
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                      Out of range
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={testFilter}
          onChange={(e) => setTestFilter(e.target.value)}
          placeholder="Filter by test name (e.g., HbA1c, Glucose)..."
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ObservationVerificationStatus | '')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All verification states</option>
          <option value="VERIFIED">Verified</option>
          <option value="CORRECTED">Corrected</option>
          <option value="FLAGGED">Flagged</option>
          <option value="UNVERIFIED">Unverified</option>
        </select>

        <label className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={abnormalOnly}
            onChange={(e) => setAbnormalOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-600"
          />
          <span>Abnormal only</span>
        </label>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-14">
          <div className="h-7 w-7 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
        </div>
      ) : observations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Activity className="mx-auto h-9 w-9 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No medical observations found
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Upload and extract a lab report or add an observation manually.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Test</th>
                <th className="px-4 py-3">Value</th>
                <th className="px-4 py-3">Reference Range</th>
                <th className="px-4 py-3">Test Date</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {observations.map((obs) => (
                <tr key={obs.id} className={obs.isAbnormal ? 'bg-rose-50/30' : 'hover:bg-slate-50'}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{obs.testName}</p>
                    <p className="text-[11px] text-slate-400">{obs.normalizedKey}</p>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    <span
                      className={`font-bold ${
                        obs.isAbnormal ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {obs.numericValue ?? obs.valueText ?? '—'} {obs.unit ?? ''}
                    </span>
                    {obs.isAbnormal && (
                      <span className="ml-1.5 inline-block rounded bg-rose-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-rose-800">
                        ABNORMAL
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {obs.referenceRangeText ||
                      (obs.referenceRangeMin !== null || obs.referenceRangeMax !== null
                        ? `${obs.referenceRangeMin ?? ''} – ${obs.referenceRangeMax ?? ''} ${obs.unit ?? ''}`
                        : '—')}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {new Date(obs.testDate).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {obs.document ? obs.document.title : 'Manual Entry'}
                    {obs.extractionConfidence !== null && (
                      <span className="block text-[10px] text-slate-400">
                        Conf: {Math.round(obs.extractionConfidence * 100)}%
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${verificationStyles[obs.verificationStatus]}`}
                    >
                      {obs.verificationStatus === 'FLAGGED' && (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {obs.verificationStatus}
                    </span>
                    {obs.uncertaintyReason && (
                      <p className="mt-0.5 max-w-[180px] truncate text-[10px] text-amber-700">
                        {obs.uncertaintyReason}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {(obs.verificationStatus === 'UNVERIFIED' ||
                        obs.verificationStatus === 'FLAGGED') && (
                        <button
                          type="button"
                          onClick={() => handleQuickVerify(obs)}
                          title="Mark as Verified"
                          className="rounded border border-emerald-200 bg-emerald-50 p-1 text-emerald-700 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingObs(obs);
                          setModalOpen(true);
                        }}
                        title="Edit / Correct"
                        className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(obs.id)}
                        title="Delete"
                        className="rounded border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ObservationFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingObs(null);
        }}
        patientId={patientId}
        existingObservation={editingObs}
        onSaved={() => {
          loadObservations();
          onDataChanged?.();
        }}
      />
    </div>
  );
}

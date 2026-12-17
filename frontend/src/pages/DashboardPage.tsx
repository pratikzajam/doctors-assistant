import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarClock,
  FileText,
  Users,
} from 'lucide-react';
import { dashboardApi } from '../api/dashboard.api';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DashboardSummary } from '../types';

export function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    dashboardApi
      .getSummary()
      .then((data) => setSummary(data))
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load dashboard summary')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome, {user?.fullName}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Clinical overview of your patient records, recent documents, and scheduled follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/patients"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Users className="h-4 w-4 text-teal-600" />
            Manage Patients
          </Link>
          <Link
            to="/ai-assistant"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Bot className="h-4 w-4" />
            Open AI Assistant
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading || !summary ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              to="/patients"
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Total Patients</p>
                <Users className="h-5 w-5 text-teal-600" />
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">{summary.stats.totalPatients}</p>
              <p className="mt-1 text-xs text-slate-400">Assigned to your care</p>
            </Link>

            <Link
              to="/consultations"
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Consultations</p>
                <CalendarClock className="h-5 w-5 text-sky-600" />
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {summary.stats.totalConsultations}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {summary.stats.upcomingFollowUpsCount} upcoming follow-up(s)
              </p>
            </Link>

            <Link
              to="/documents"
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Medical Documents</p>
                <FileText className="h-5 w-5 text-indigo-600" />
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {summary.stats.totalDocuments}
              </p>
              <p className="mt-1 text-xs text-amber-700">
                {summary.stats.documentsNeedingReview} awaiting doctor review
              </p>
            </Link>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Abnormal Observations</p>
                <Activity className="h-5 w-5 text-rose-600" />
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {summary.stats.abnormalObservationsCount}
              </p>
              <p className="mt-1 text-xs text-slate-400">Out-of-range lab/vital metrics</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Recent Consultations */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Recent Consultations</h2>
                <Link
                  to="/consultations"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {summary.recentConsultations.length === 0 ? (
                <p className="text-xs text-slate-500">No consultations recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {summary.recentConsultations.map((c) => (
                    <Link
                      key={c.id}
                      to={`/patients/${c.patientId}`}
                      className="block rounded-lg border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-teal-200 hover:bg-teal-50/30"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-teal-700">
                          {c.patient?.fullName} ({c.patient?.patientCode})
                        </span>
                        <span>{new Date(c.consultationDate).toLocaleDateString()}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-900 line-clamp-1">
                        {c.chiefComplaint}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Recently Uploaded Documents */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Recently Uploaded Documents</h2>
                <Link
                  to="/documents"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {summary.recentDocuments.length === 0 ? (
                <p className="text-xs text-slate-500">No documents uploaded yet.</p>
              ) : (
                <div className="space-y-3">
                  {summary.recentDocuments.map((d) => (
                    <Link
                      key={d.id}
                      to={`/patients/${d.patientId}`}
                      className="block rounded-lg border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-teal-200 hover:bg-teal-50/30"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {d.patient?.fullName}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            d.processingStatus === 'VERIFIED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : d.processingStatus === 'NEEDS_REVIEW'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {d.processingStatus.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-900 line-clamp-1">
                        {d.title}
                      </p>
                      {d.uncertaintyCount > 0 && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-amber-700">
                          <AlertTriangle className="h-3 w-3" />
                          {d.uncertaintyCount} uncertain field(s) flagged
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Follow-ups */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Upcoming Follow-ups</h2>
                <Link
                  to="/consultations"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  Schedule <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {summary.upcomingFollowUps.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming follow-ups scheduled.</p>
              ) : (
                <div className="space-y-3">
                  {summary.upcomingFollowUps.map((f) => (
                    <Link
                      key={f.id}
                      to={`/patients/${f.patientId}`}
                      className="block rounded-lg border border-slate-100 bg-slate-50/70 p-3 transition-colors hover:border-teal-200 hover:bg-teal-50/30"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-800">
                          {f.patient?.fullName} ({f.patient?.patientCode})
                        </span>
                        <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                          {f.followUpDate
                            ? new Date(f.followUpDate).toLocaleDateString()
                            : 'Scheduled'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-1">
                        Re: {f.chiefComplaint}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

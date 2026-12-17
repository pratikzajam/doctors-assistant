import {
  AlertTriangle,
  Bot,
  ClipboardCheck,
  Compass,
  FileSearch,
  ShieldAlert,
  User as UserIcon,
} from 'lucide-react';
import { ChatMessage } from '../../types';

const sourceTypeBadge: Record<string, string> = {
  DOCUMENT: 'bg-teal-50 text-teal-800 border-teal-200',
  CONSULTATION: 'bg-sky-50 text-sky-800 border-sky-200',
  OBSERVATION: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PATIENT_PROFILE: 'bg-slate-100 text-slate-700 border-slate-200',
};

const obsCategoryLabel: Record<string, string> = {
  ABNORMAL_VALUE: 'Abnormal Value',
  TREND: 'Historical Trend',
  RELATIONSHIP: 'Potential Relationship',
  INCONSISTENCY: 'Missing / Inconsistent Data',
  SUMMARY: 'Synthesis',
};

export function ClinicalMessageCard({ message }: { message: ChatMessage }) {
  if (message.role === 'USER') {
    return (
      <div className="flex justify-end">
        <div className="flex max-w-2xl items-start gap-2.5 rounded-2xl rounded-tr-xs bg-teal-600 px-4 py-3 text-sm text-white shadow-xs">
          <div className="flex-1 whitespace-pre-wrap">{message.content}</div>
          <UserIcon className="mt-0.5 h-4 w-4 shrink-0 opacity-85" />
        </div>
      </div>
    );
  }

  const payload = message.structuredPayload;
  const facts = payload?.recordedFacts ?? [];
  const observations = payload?.aiObservations ?? [];
  const investigations = payload?.suggestedInvestigations ?? [];
  const uncertainties = payload?.uncertainties ?? [];

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-3xl space-y-3 rounded-2xl rounded-tl-xs border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Bot className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              AI Clinical Support Response
            </p>
            <p className="mt-1 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
              {message.content}
            </p>
          </div>
        </div>

        {/* Recorded Facts (Evidence from Patient Records) */}
        {facts.length > 0 && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-teal-900">
              <ClipboardCheck className="h-4 w-4 text-teal-700" />
              <span>Recorded Facts (From Patient Records)</span>
            </div>
            <ul className="space-y-2">
              {facts.map((fact, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-teal-100 bg-white px-3 py-2 text-xs text-slate-800"
                >
                  <p>{fact.statement}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-medium ${sourceTypeBadge[fact.sourceType] ?? sourceTypeBadge.PATIENT_PROFILE}`}
                    >
                      {fact.sourceType}
                    </span>
                    <span className="font-medium text-slate-700">{fact.sourceName}</span>
                    {fact.sourceDate && <span>• {fact.sourceDate}</span>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* AI-Generated Clinical Observations */}
        {observations.length > 0 && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                <FileSearch className="h-4 w-4 text-indigo-700" />
                <span>AI-Generated Observations (Not a Diagnosis)</span>
              </div>
            </div>
            <ul className="space-y-2">
              {observations.map((obs, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs text-slate-800"
                >
                  <span className="mb-1 inline-block rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                    {obsCategoryLabel[obs.category] ?? obs.category}
                  </span>
                  <p>{obs.observation}</p>
                  {obs.supportingSources.length > 0 && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Sources: {obs.supportingSources.join(' • ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Suggested Areas for Doctor Investigation */}
        {investigations.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Compass className="h-4 w-4 text-slate-600" />
              <span>Areas You May Wish to Investigate</span>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
              {investigations.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Uncertainties & Gaps */}
        {uncertainties.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <span>Uncertainties &amp; Missing Information</span>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-amber-900">
              {uncertainties.map((u, idx) => (
                <li key={idx}>{u}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Clinical Decision Disclaimer */}
        <div className="flex items-center gap-1.5 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>
            {payload?.clinicalDisclaimer ||
              'AI clinical support only. All diagnoses, prescriptions, and clinical decisions remain with the treating physician.'}
          </span>
        </div>
      </div>
    </div>
  );
}

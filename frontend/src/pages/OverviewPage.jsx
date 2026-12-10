import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  ClipboardCheck,
  Clock,
  FileText,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../api/client';

export default function OverviewPage({ onNavigate, user }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .overview()
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load clinical overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading clinical overview...</div>;
  }
  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-xs text-rose-700">
        {error || 'Unable to load overview data.'}
      </div>
    );
  }

  const quickActions = [
    {
      page: 'screening',
      title: 'EEG Screening Lab',
      desc: 'Evaluate an EEG recording with multi-model probability scoring and key factor attributions.',
      icon: BrainCircuit,
      accent: 'text-indigo-700 bg-indigo-50 border-indigo-100',
    },
    {
      page: 'mdq',
      title: 'MDQ Assessment',
      desc: 'Complete or review the 13-item Mood Disorder Questionnaire alongside EEG findings.',
      icon: ClipboardCheck,
      accent: 'text-sky-700 bg-sky-50 border-sky-100',
    },
    {
      page: 'mood',
      title: 'Daily Mood Journal',
      desc: 'Track daily mood, activation energy, and sleep patterns with automated trend alerts.',
      icon: Activity,
      accent: 'text-emerald-700 bg-emerald-50 border-emerald-100',
    },
    {
      page: 'reports',
      title: 'Review Queue & Reports',
      desc: 'Manage patient records, complete clinician sign-offs, and print clinical summary reports.',
      icon: FileText,
      accent: 'text-slate-700 bg-slate-100 border-slate-200',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
              <Sparkles className="h-3 w-3" />
              MindCare Clinical Workstation
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
              Welcome back, {user?.full_name || 'Clinician'}
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Monitor recent EEG screenings, patient mood trajectories, and pending clinician evaluations.
            </p>
          </div>
          <button
            onClick={() => onNavigate('screening')}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-400"
          >
            <BrainCircuit className="h-4 w-4" /> New EEG Screening
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Registered Patients</span>
            <span className="rounded-xl bg-sky-50 p-2 text-sky-700">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-slate-900">{data.counts.patients}</div>
          <div className="mt-1 text-[11px] text-slate-500">Active profiles in care roster</div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>EEG Screenings</span>
            <span className="rounded-xl bg-indigo-50 p-2 text-indigo-700">
              <BrainCircuit className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-slate-900">{data.counts.screenings}</div>
          <div className="mt-1 text-[11px] text-slate-500">Completed neuro-screening runs</div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Reviews</span>
            <span className="rounded-xl bg-amber-50 p-2 text-amber-700">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-slate-900">{data.counts.pending_reviews}</div>
          <div className="mt-1 text-[11px] text-slate-500">Awaiting clinician sign-off</div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>MDQ & Mood Logs</span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700">
              <ClipboardCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold text-slate-900">
            {data.counts.mdq_assessments} <span className="text-sm font-normal text-slate-400">MDQ</span> /{' '}
            {data.counts.mood_logs} <span className="text-sm font-normal text-slate-400">Logs</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Supporting symptom & longitudinal records</div>
        </div>
      </div>

      {/* Clinical Actions + Recent Screenings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs lg:col-span-7">
          <h2 className="text-sm font-bold text-slate-900">Clinical Workflows</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Select a module to evaluate patients, log daily mood trends, or review screening reports.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.page}
                  onClick={() => onNavigate(act.page)}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/60 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/30"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex rounded-xl border p-2 ${act.accent}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                    </div>
                    <div className="mt-3 text-xs font-semibold text-slate-900">{act.title}</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{act.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent EEG Screenings</h2>
            <button onClick={() => onNavigate('reports')} className="text-xs font-semibold text-indigo-600 hover:underline">
              View queue
            </button>
          </div>

          {data.recent_screenings.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
              No screenings recorded yet. Open the EEG Screening Lab to run an evaluation.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {data.recent_screenings.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-3 text-xs">
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-semibold text-slate-900">
                      {s.patient_name || 'Clinical Evaluation'}{' '}
                      <span className="font-mono text-[11px] font-normal text-slate-500">{s.screening_code}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span className="truncate">{s.predicted_label}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono font-bold text-slate-900">
                      {(s.bipolar_probability * 100).toFixed(1)}%
                    </div>
                    <span
                      className={`mt-0.5 inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize ${
                        s.clinician_status === 'reviewed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : s.clinician_status === 'follow_up_recommended'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {s.clinician_status.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ClipboardCheck,
  Database,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Network,
  Sparkles,
  Waves,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Clinical Workspace',
    items: [
      { id: 'overview', title: 'Overview & Cohort', icon: LayoutDashboard },
      { id: 'screening', title: 'EEG Screening Lab', icon: BrainCircuit },
      { id: 'mdq', title: 'MDQ Assessment', icon: ClipboardCheck },
      { id: 'mood', title: 'Daily Mood Journal', icon: Activity },
    ],
  },
  {
    label: 'Neuro-Analytics & XAI',
    items: [
      { id: 'eda', title: 'Dataset & EDA', icon: Database },
      { id: 'bandpower', title: 'AB Band Power', icon: Waves },
      { id: 'connectivity', title: 'COH Connectivity', icon: Network },
      { id: 'pca', title: 'Features & PCA', icon: GitBranch },
      { id: 'models', title: 'Models & SHAP', icon: BarChart3 },
    ],
  },
  {
    label: 'Clinician Operations',
    items: [
      { id: 'reports', title: 'Review Queue & Reports', icon: FileText },
    ],
  },
];

export default function Sidebar({ activePage, onSelect, user, dbBackend, onLogout }) {
  return (
    <aside className="no-print flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex items-center gap-2.5 border-b border-slate-200 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
          <Sparkles className="h-4.5 w-4.5" />
        </div>
        <div>
          <div className="text-sm font-bold tracking-tight text-slate-900">MindCare AI</div>
          <div className="text-[11px] font-medium text-slate-500">QEEG Screening Console</div>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelect(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-700/15'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                    <span>{item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-3.5">
        <div className="mb-2.5 flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500">
          <span>Storage Engine</span>
          <span className="font-mono font-semibold uppercase text-teal-700">{dbBackend || 'mongodb'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-900">{user?.full_name}</div>
            <div className="truncate text-[11px] capitalize text-slate-500">
              {user?.role} • {user?.department || 'Clinical'}
            </div>
          </div>
          <button
            onClick={onLogout}
            title="Sign out"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}

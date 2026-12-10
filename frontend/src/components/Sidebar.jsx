import React from 'react';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ClipboardCheck,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Sparkles,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Clinical Care',
    items: [
      { id: 'overview', title: 'Overview', icon: LayoutDashboard },
      { id: 'screening', title: 'EEG Screening Lab', icon: BrainCircuit },
      { id: 'mdq', title: 'MDQ Assessment', icon: ClipboardCheck },
      { id: 'mood', title: 'Daily Mood Journal', icon: Activity },
    ],
  },
  {
    label: 'Analytics & Insights',
    items: [
      { id: 'pca', title: 'Features & PCA', icon: GitBranch },
      { id: 'models', title: 'Models & SHAP', icon: BarChart3 },
    ],
  },
  {
    label: 'Reports & Records',
    items: [
      { id: 'reports', title: 'Review Queue & Reports', icon: FileText },
    ],
  },
];

export default function Sidebar({ activePage, onSelect, user, onLogout }) {
  const initials = (user?.full_name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <aside className="no-print flex w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-200">
      <div className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-4.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white shadow-sm shadow-indigo-500/30">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-bold tracking-tight text-white">MindCare AI</div>
          <div className="text-[11px] font-medium text-slate-400">Clinical Screening Portal</div>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {group.label}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelect(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-all ${
                      active
                        ? 'bg-indigo-500/15 font-semibold text-white ring-1 ring-indigo-400/30 shadow-xs'
                        : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-400' : 'text-slate-500'}`} />
                    <span>{item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800/80 p-4">
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-xs font-bold text-indigo-300">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">{user?.full_name}</div>
              <div className="truncate text-[11px] capitalize text-slate-400">
                {user?.role}
              </div>
            </div>
          </div>
          <button
            onClick={onLogout}
            title="Sign out"
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}

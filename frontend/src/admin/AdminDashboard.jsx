import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  Copy,
  ClipboardList,
  Clock,
  Download,
  FileCheck2,
  GraduationCap,
  Layers3,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Upload,
  UserCheck,
  UserCog,
  Users,
  Printer,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link, useNavigate } from 'react-router-dom';
import { adminSystemApi, drivesApi } from '../services/endpoints';
import { Spinner } from '../components/UI';
import { useAuth } from '../context/AuthContext';

const COLORS = {
  emerald: '#0f766e',
  emeraldLight: '#10b981',
  green: '#16a34a',
  violet: '#7c3aed',
  blue: '#2563eb',
  amber: '#f59e0b',
  rose: '#e11d48',
  gold: '#B8843F',
  slate: '#64748b',
};

const FUNNEL_COLORS = [
  'from-emerald-700 to-teal-500',
  'from-teal-600 to-cyan-500',
  'from-sky-600 to-blue-500',
  'from-indigo-600 to-violet-500',
  'from-violet-600 to-purple-500',
  'from-amber-600 to-yellow-500',
];

const SCORE_BAND_COLORS = ['#f43f5e', '#f59e0b', '#3b82f6', '#10b981'];

const formatCount = (value) => {
  const count = Number(value);
  return Number.isFinite(count) ? count.toLocaleString() : '0';
};

const formatPercent = (value, decimals = 1) => {
  const percentage = Number(value);
  return `${Number.isFinite(percentage) ? percentage.toFixed(decimals) : '0.0'}%`;
};

const formatDate = (value, options) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString(undefined, options);
};

const formatRelativeTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];

  for (const [unit, interval] of units) {
    if (Math.abs(seconds) >= interval) {
      return formatter.format(Math.round(seconds / interval), unit);
    }
  }
  return 'just now';
};

const activityMeta = {
  LOGIN: { label: 'Signed in', tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70' },
  LOGOUT: { label: 'Signed out', tone: 'bg-slate-100 text-slate-600 ring-slate-200/70' },
  CREATE_DRIVE: { label: 'Created a campus drive', tone: 'bg-amber-50 text-amber-700 ring-amber-200/70' },
  ASSIGN_STUDENTS_EXAM: { label: 'Assigned candidates to exam', tone: 'bg-violet-50 text-violet-700 ring-violet-200/70' },
  PUBLISH_EXAM: { label: 'Published an examination', tone: 'bg-blue-50 text-blue-700 ring-blue-200/70' },
  CREATE_EMPLOYEE: { label: 'Added a staff account', tone: 'bg-teal-50 text-teal-700 ring-teal-200/70' },
  GOOGLE_CANDIDATE_REGISTRATION_SUBMITTED: {
    label: 'Candidate registration submitted',
    tone: 'bg-cyan-50 text-cyan-700 ring-cyan-200/70',
  },
  SUBMIT_EXAM: { label: 'Exam attempt submitted', tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70' },
};

const readDashboardStorage = (key, fallback) => {
  try {
    const stored = window.localStorage.getItem(key);
    if (!stored) return fallback;
    const parsed = JSON.parse(stored);
    if (Array.isArray(fallback)) return Array.isArray(parsed) ? parsed : fallback;
    if (fallback && typeof fallback === 'object') {
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? { ...fallback, ...parsed }
        : fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
};

const dashboardFilterFromUrl = () => {
  const params = new URLSearchParams(window.location.search);
  return {
    driveId: params.get('drive') || '',
    startDate: params.get('from') || '',
    endDate: params.get('to') || '',
  };
};

function CustomTooltip({ active, payload, label, labelFormatter }) {
  if (!active || !payload?.length) return null;
  const heading = labelFormatter ? labelFormatter(label) : label;
  return (
    <div className="min-w-[150px] rounded-xl border border-slate-700/80 bg-slate-900/95 px-3.5 py-2.5 text-xs text-white shadow-2xl backdrop-blur-md">
      {heading && (
        <p className="mb-1.5 border-b border-white/10 pb-1 font-semibold text-emerald-200">{heading}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.fill || COLORS.emeraldLight }}
              />
              {entry.name}
            </span>
            <span className="font-bold tabular-nums text-white">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Panel({ children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_24px_-8px_rgba(15,23,42,0.08)] transition duration-200 hover:border-slate-300/80 ${className}`}
    >
      {children}
    </section>
  );
}

function PanelHeading({ eyebrow, title, description, action, icon: Icon }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {Icon && (
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 text-teal-700 ring-1 ring-emerald-200/60">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700/80">{eyebrow}</p>
          <h2 className="mt-0.5 text-base font-bold tracking-tight text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function MetricCard({ label, value, note, badge, icon: Icon, gradient, accentBar, to, pinned, onTogglePin }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.12)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(6,49,31,0.22)] sm:p-5">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accentBar} opacity-80 transition group-hover:opacity-100`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {to ? <Link className="hover:text-emerald-800 hover:underline" to={to}>{label}</Link> : label}
          </p>
          <p className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-950 tabular-nums sm:text-[28px]">
            {value}
          </p>
        </div>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white shadow-md`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="truncate text-xs text-slate-500">{note}</p>
        <div className="flex shrink-0 items-center gap-2">
          {badge && (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
            {badge}
          </span>
          )}
          <button
            type="button"
            aria-pressed={pinned}
            aria-label={`${pinned ? 'Unpin' : 'Pin'} ${label} metric`}
            onClick={onTogglePin}
            className={`rounded-md p-1 transition ${pinned ? 'text-amber-600 hover:bg-amber-50' : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600'}`}
            title={pinned ? 'Remove from pinned metrics' : 'Pin this metric'}
          >
            <Bookmark className={`h-3.5 w-3.5 ${pinned ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>
    </div>
  );
}

function ActionCenterStrip({ kpis, isRecruitmentAdmin }) {
  const items = [
    ...(isRecruitmentAdmin
      ? [
          {
            label: 'Student approvals',
            count: Number(kpis.pending_student_approvals) || 0,
            hint: 'Awaiting activation',
            to: '/admin/students',
            icon: UserCheck,
            activeTone: 'border-amber-200 bg-amber-50/70 hover:bg-amber-50',
            iconActive: 'bg-amber-500 text-white',
            countActive: 'text-amber-800',
          },
          {
            label: 'Profile change requests',
            count: Number(kpis.pending_profile_requests) || 0,
            hint: 'Need admin review',
            to: '/admin/students',
            icon: FileCheck2,
            activeTone: 'border-blue-200 bg-blue-50/70 hover:bg-blue-50',
            iconActive: 'bg-blue-600 text-white',
            countActive: 'text-blue-800',
          },
        ]
      : []),
    {
      label: 'Active restrictions',
      count: Number(kpis.active_restrictions) || 0,
      hint: 'Locked exam attempts',
      to: isRecruitmentAdmin ? '/admin/live-monitoring' : '/admin/security',
      icon: ShieldAlert,
      activeTone: 'border-rose-200 bg-rose-50/70 hover:bg-rose-50',
      iconActive: 'bg-rose-600 text-white',
      countActive: 'text-rose-800',
    },
    {
      label: 'Flagged violations',
      count: Number(kpis.flagged_violations) || 0,
      hint: 'Pending proctor review',
      to: isRecruitmentAdmin ? '/admin/live-monitoring' : '/admin/security',
      icon: AlertTriangle,
      activeTone: 'border-orange-200 bg-orange-50/70 hover:bg-orange-50',
      iconActive: 'bg-orange-500 text-white',
      countActive: 'text-orange-800',
    },
  ];

  return (
    <section aria-label="Action center" className={`grid gap-3 ${items.length === 4 ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-2'}`}>
      {items.map((item) => {
        const Icon = item.icon;
        const needsAction = item.count > 0;
        return (
          <Link
            key={item.label}
            to={item.to}
            className={`group flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              needsAction ? item.activeTone : 'border-emerald-200/70 bg-emerald-50/40 hover:bg-emerald-50/80'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${
                  needsAction ? item.iconActive : 'bg-emerald-600 text-white'
                }`}
              >
                {needsAction ? <Icon className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">{item.label}</p>
                <p className="truncate text-[11px] text-slate-500">
                  {needsAction ? item.hint : 'All clear right now'}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`text-xl font-extrabold tabular-nums ${
                  needsAction ? item.countActive : 'text-emerald-700'
                }`}
              >
                {formatCount(item.count)}
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700" />
            </div>
          </Link>
        );
      })}
    </section>
  );
}

function QuickCommandBar({ isRecruitmentAdmin, isSuperAdmin }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);

  const commands = useMemo(
    () => [
      { label: 'Exam Management', desc: 'Create, publish & upload papers', to: '/admin/exams', icon: ClipboardList, show: true },
      { label: 'Results & Review', desc: 'Review scores & pass/fail', to: '/admin/results', icon: Award, show: true },
      { label: 'Proctoring Settings', desc: 'Tab-switch & security rules', to: '/admin/security', icon: ShieldCheck, show: true },
      { label: 'Candidates / Users', desc: 'Approve & manage students', to: '/admin/students', icon: Users, show: isRecruitmentAdmin },
      { label: 'Campus Drives', desc: 'Schedule recruitment events', to: '/admin/drives', icon: BriefcaseBusiness, show: isRecruitmentAdmin },
      { label: 'Partner Colleges', desc: 'College codes & TPO contacts', to: '/admin/colleges', icon: Building2, show: isRecruitmentAdmin },
      { label: 'Live Monitoring', desc: 'Real-time attempts & alerts', to: '/admin/live-monitoring', icon: Activity, show: isRecruitmentAdmin },
      { label: 'Excel Reports', desc: 'Export recruitment workbooks', to: '/admin/reports', icon: Download, show: isRecruitmentAdmin },
      { label: 'Interview Management', desc: 'Rounds, panels & decisions', to: '/admin/interviews', icon: CalendarDays, show: isRecruitmentAdmin },
      { label: 'Audit Logs', desc: 'System & security trail', to: '/admin/audit-logs', icon: FileCheck2, show: isRecruitmentAdmin },
      { label: 'Admin Management', desc: 'HR, Examiners & Interviewers', to: '/admin/employees', icon: UserCog, show: isSuperAdmin },
    ].filter((c) => c.show),
    [isRecruitmentAdmin, isSuperAdmin],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 6);
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q),
    );
  }, [commands, query]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (event.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative w-full xl:w-80">
      <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 backdrop-blur-md transition focus-within:border-emerald-300/70 focus-within:bg-white/15">
        <Search className="h-4 w-4 shrink-0 text-emerald-200" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Quick jump (Ctrl+K)…"
          className="w-full bg-transparent text-xs text-white placeholder:text-emerald-100/60 focus:outline-none"
        />
        <kbd className="hidden rounded border border-white/20 bg-black/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-100/80 sm:inline">
          ⌘K
        </kbd>
      </div>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-full min-w-[260px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="border-b border-slate-100 bg-slate-50/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Quick Navigation
          </div>
          {filtered.length ? (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
              {filtered.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <li key={cmd.to}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setOpen(false);
                        setQuery('');
                        navigate(cmd.to);
                      }}
                      className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-emerald-50"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-slate-800">{cmd.label}</span>
                        <span className="block truncate text-[11px] text-slate-500">{cmd.desc}</span>
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-4 text-center text-xs text-slate-500">No matching modules found.</p>
          )}
        </div>
      )}
    </div>
  );
}

function AnalyticsPanel({ trend }) {
  const [range, setRange] = useState('30');
  const [chartType, setChartType] = useState('area');
  const visibleTrend = range === 'all' ? trend : trend.slice(-Number(range));
  const totalRegs = visibleTrend.reduce((sum, item) => sum + (Number(item.registrations) || 0), 0);
  const totalAssign = visibleTrend.reduce((sum, item) => sum + (Number(item.exam_assignments) || 0), 0);

  return (
    <Panel className="h-full p-5 sm:p-6">
      <PanelHeading
        eyebrow="Recruitment Velocity"
        title="Registrations & exam assignments"
        description={`${formatCount(totalRegs)} registrations · ${formatCount(totalAssign)} assignments in window`}
        icon={TrendingUp}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 p-1" aria-label="Chart type">
              {[
                ['area', 'Area'],
                ['bar', 'Bar'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setChartType(value)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    chartType === value ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex rounded-lg bg-slate-100 p-1" aria-label="Chart date range">
              {[
                ['7', '7D'],
                ['30', '30D'],
                ['all', 'All'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRange(value)}
                  aria-pressed={range === value}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    range === value ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs">
        <span className="inline-flex items-center gap-2 font-semibold text-slate-600">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
          Candidate registrations
        </span>
        <span className="inline-flex items-center gap-2 font-semibold text-slate-600">
          <span className="h-2.5 w-2.5 rounded-full bg-violet-600" />
          Exam assignments
        </span>
      </div>

      {visibleTrend.length ? (
        <div className="mt-3 h-[272px] min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={visibleTrend} margin={{ top: 12, right: 8, bottom: 0, left: -18 }}>
                <defs>
                  <linearGradient id="registrationFillPro" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS.emerald} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={COLORS.emerald} stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="assignmentFillPro" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS.violet} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={COLORS.violet} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#eef2f6" strokeDasharray="4 5" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value) => formatDate(`${value}T00:00:00`, { month: 'short', day: 'numeric' })}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={26}
                />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  content={
                    <CustomTooltip
                      labelFormatter={(value) => formatDate(`${value}T00:00:00`, { dateStyle: 'medium' })}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="registrations"
                  name="Registrations"
                  stroke={COLORS.emerald}
                  strokeWidth={2.5}
                  fill="url(#registrationFillPro)"
                  activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="exam_assignments"
                  name="Exam assignments"
                  stroke={COLORS.violet}
                  strokeWidth={2.5}
                  fill="url(#assignmentFillPro)"
                  activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            ) : (
              <BarChart data={visibleTrend} margin={{ top: 12, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="#eef2f6" strokeDasharray="4 5" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value) => formatDate(`${value}T00:00:00`, { month: 'short', day: 'numeric' })}
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={26}
                />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  content={
                    <CustomTooltip
                      labelFormatter={(value) => formatDate(`${value}T00:00:00`, { dateStyle: 'medium' })}
                    />
                  }
                />
                <Bar dataKey="registrations" name="Registrations" fill={COLORS.emerald} radius={[5, 5, 0, 0]} maxBarSize={22} />
                <Bar dataKey="exam_assignments" name="Exam assignments" fill={COLORS.violet} radius={[5, 5, 0, 0]} maxBarSize={22} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-5 flex h-[272px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
          Registration and assignment activity will appear here.
        </div>
      )}
    </Panel>
  );
}

function ExamStatusPanel({ kpis, passRate, evaluatedCount }) {
  const statuses = [
    { name: 'Pending', value: Number(kpis.pending_examinations) || 0, color: COLORS.amber },
    { name: 'In progress', value: Number(kpis.ongoing_examinations) || 0, color: COLORS.blue },
    { name: 'Submitted', value: Number(kpis.submitted_examinations) || 0, color: COLORS.emerald },
  ];
  const chartData = statuses.filter((s) => s.value > 0);
  const total = statuses.reduce((sum, s) => sum + s.value, 0);

  return (
    <Panel className="flex h-full flex-col justify-between p-5 sm:p-6">
      <PanelHeading eyebrow="Assessment Pipeline" title="Exam assignment status" icon={ClipboardList} />
      {total ? (
        <>
          <div className="relative mx-auto my-2 h-52 w-full max-w-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={64}
                  outerRadius={88}
                  paddingAngle={4}
                  cornerRadius={6}
                  stroke="none"
                >
                  {chartData.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                {formatCount(total)}
              </span>
              <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                assignments
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            {statuses.map((status) => {
              const share = total ? Math.round((status.value / total) * 100) : 0;
              return (
                <div key={status.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: status.color }} />
                      {status.name}
                    </span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatCount(status.value)} <span className="font-medium text-slate-400">({share}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${share}%`, backgroundColor: status.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="my-6 flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center">
          <ClipboardList className="h-7 w-7 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">No exam assignments yet</p>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-teal-50/70 px-3.5 py-2.5 text-xs">
        <span className="font-medium text-slate-600">
          Pass rate ({formatCount(evaluatedCount)} evaluated)
        </span>
        <span className="font-extrabold tabular-nums text-emerald-800">{formatPercent(passRate)}</span>
      </div>
    </Panel>
  );
}

function HiringFunnelPanel({ funnel }) {
  const maxCount = Math.max(1, ...funnel.map((s) => Number(s.count) || 0));
  const first = Number(funnel[0]?.count) || 0;
  const last = Number(funnel[funnel.length - 1]?.count) || 0;
  const overallConversion = first > 0 ? (last / first) * 100 : 0;

  return (
    <Panel className="h-full p-5 sm:p-6">
      <PanelHeading
        eyebrow="Conversion Funnel"
        title="Hiring pipeline conversion"
        description="Drop-off & conversion across every stage"
        icon={Sparkles}
        action={
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200/70">
            Overall: {formatPercent(overallConversion)}
          </span>
        }
      />
      <div className="mt-5 space-y-3.5">
        {funnel.map((step, index) => {
          const count = Number(step.count) || 0;
          const prev = index > 0 ? Number(funnel[index - 1].count) || 0 : count;
          const widthPct = count > 0 ? Math.max(6, (count / maxCount) * 100) : 0;
          const stepRate = index === 0 ? 100 : prev > 0 ? (count / prev) * 100 : 0;
          return (
            <div key={step.stage} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-2 font-bold text-slate-700">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-500">
                    {index + 1}
                  </span>
                  {step.stage}
                </span>
                <div className="flex items-center gap-2">
                  {index > 0 && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                      {formatPercent(stepRate, 0)} conv
                    </span>
                  )}
                  <span className="w-8 text-right font-extrabold tabular-nums text-slate-900">
                    {formatCount(count)}
                  </span>
                </div>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${FUNNEL_COLORS[index % FUNNEL_COLORS.length]} transition-all duration-700`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function InsightsTabsPanel({ scoreDistribution, branchBreakdown, driveParticipation, collegePerformance }) {
  const [tab, setTab] = useState('scores');
  const tabs = [
    { id: 'scores', label: 'Score Bands' },
    { id: 'branches', label: 'Branches & CGPA' },
    { id: 'drives', label: 'Drives' },
    { id: 'colleges', label: 'Colleges' },
  ];

  const hasScores = scoreDistribution.some((b) => Number(b.count) > 0);
  const hasDrives = driveParticipation.some((d) => Number(d.students) > 0);

  return (
    <Panel className="h-full p-5 sm:p-6">
      <PanelHeading
        eyebrow="Deep Insights"
        title="Score distribution & analytics"
        description="Switch views to inspect scores, branches, drives & colleges"
        icon={BarChart3}
      />

      <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
              tab === item.id ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-4 h-[235px] min-w-0">
        {tab === 'scores' && (
          hasScores ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreDistribution} margin={{ top: 12, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="#eef2f6" strokeDasharray="4 5" vertical={false} />
                <XAxis dataKey="band" tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" name="Candidates" radius={[10, 10, 0, 0]} maxBarSize={56}>
                  {scoreDistribution.map((entry, idx) => (
                    <Cell key={entry.band} fill={SCORE_BAND_COLORS[idx % SCORE_BAND_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartBox text="Score bands will populate as soon as exam attempts are evaluated." />
          )
        )}

        {tab === 'branches' && (
          branchBreakdown.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={branchBreakdown} margin={{ top: 12, right: 10, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="#eef2f6" strokeDasharray="4 5" vertical={false} />
                <XAxis
                  dataKey="branch"
                  tick={{ fill: '#64748b', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v && v.length > 14 ? `${v.slice(0, 12)}…` : v)}
                />
                <YAxis yAxisId="left" allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 10]} tick={{ fill: '#B8843F', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar yAxisId="left" dataKey="students" name="Candidates" fill={COLORS.emerald} radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Line yAxisId="right" type="monotone" dataKey="avg_cgpa" name="Avg CGPA" stroke={COLORS.gold} strokeWidth={2.5} dot={{ r: 4, fill: COLORS.gold }} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartBox text="Branch analytics will appear once candidates register." />
          )
        )}

        {tab === 'drives' && (
          hasDrives ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={driveParticipation} margin={{ top: 12, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="#eef2f6" strokeDasharray="4 5" vertical={false} />
                <XAxis dataKey="drive" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="students" name="Registered" fill={COLORS.blue} radius={[8, 8, 0, 0]} maxBarSize={42} />
                <Bar dataKey="avg_marks" name="Avg Marks" fill={COLORS.gold} radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartBox text="Drive participation will appear when students register for drives." />
          )
        )}

        {tab === 'colleges' && (
          collegePerformance.length ? (
            <div className="flex h-full flex-col justify-center space-y-4 overflow-y-auto pr-1">
              {[...collegePerformance]
                .sort((a, b) => (Number(b.avg_percentage) || 0) - (Number(a.avg_percentage) || 0))
                .map((college, index) => {
                  const score = Math.max(0, Math.min(100, Number(college.avg_percentage) || 0));
                  const barColor = [COLORS.emerald, COLORS.violet, COLORS.blue, COLORS.amber][index % 4];
                  return (
                    <div key={college.college}>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                        <span className="truncate font-bold text-slate-700">{college.college}</span>
                        <span className="font-extrabold tabular-nums text-slate-900">
                          {formatPercent(college.avg_percentage)}
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(score > 0 ? 4 : 0, score)}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <EmptyChartBox text="College average scores will appear after exam evaluations." />
          )
        )}
      </div>
    </Panel>
  );
}

function EmptyChartBox({ text }) {
  return (
    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center text-xs text-slate-500">
      {text}
    </div>
  );
}

function ExamHealthMatrixPanel({ exams }) {
  return (
    <Panel className="h-full p-5 sm:p-6">
      <PanelHeading
        eyebrow="Live Exam Health"
        title="Active examination matrix"
        description="Completion progress & pass rates per exam"
        icon={Layers3}
        action={
          <Link to="/admin/exams" className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-900">
            Manage <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      {exams.length ? (
        <div className="mt-4 space-y-3">
          {exams.map((exam) => {
            const completion = exam.assigned > 0 ? Math.round((exam.submitted / exam.assigned) * 100) : 0;
            return (
              <div
                key={exam.exam_id}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 transition hover:border-emerald-200 hover:bg-emerald-50/30"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{exam.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-slate-600">{exam.exam_code}</span> · {exam.duration_minutes} min
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      exam.ongoing > 0
                        ? 'bg-blue-100 text-blue-700'
                        : exam.is_published
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {exam.ongoing > 0 ? `${exam.ongoing} LIVE` : exam.status}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600">
                    Submitted <strong className="text-slate-900">{exam.submitted}/{exam.assigned}</strong>
                  </span>
                  <span className="font-bold tabular-nums text-emerald-700">
                    Avg {formatPercent(exam.avg_percentage, 0)} · Pass {formatPercent(exam.pass_rate, 0)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200/70">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-400 transition-all duration-500"
                    style={{ width: `${completion}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-5 flex min-h-40 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
          No examinations created yet.
        </div>
      )}
    </Panel>
  );
}

function TopPerformersPanel({ performers }) {
  const rankStyles = [
    'bg-gradient-to-br from-amber-400 to-yellow-600 text-white shadow-amber-300/50',
    'bg-gradient-to-br from-slate-300 to-slate-500 text-white',
    'bg-gradient-to-br from-orange-400 to-amber-700 text-white',
  ];

  return (
    <Panel className="h-full p-5 sm:p-6">
      <PanelHeading
        eyebrow="Leaderboard"
        title="Top performing candidates"
        description="Highest evaluated scores in current filter"
        icon={Trophy}
        action={
          <Link to="/admin/results" className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-900">
            All results <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      {performers.length ? (
        <div className="mt-4 divide-y divide-slate-100">
          {performers.map((candidate, index) => (
            <div key={candidate.attempt_id || `${candidate.student_name}-${index}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold shadow-sm ${
                  rankStyles[index] || 'bg-slate-100 text-slate-600'
                }`}
              >
                #{index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{candidate.student_name}</p>
                <p className="truncate text-[11px] text-slate-500">
                  {candidate.college} · {candidate.branch} · {candidate.exam_title}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-extrabold tabular-nums text-slate-900">
                  {formatPercent(candidate.percentage)}
                </p>
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    candidate.pass_fail_status === 'PASS'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {candidate.pass_fail_status}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-5 flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center">
          <Trophy className="h-7 w-7 text-slate-300" />
          <p className="mt-2 text-xs font-medium text-slate-500">Top performers will rank here after exams are evaluated.</p>
        </div>
      )}
    </Panel>
  );
}

function UpcomingDrivesPanel({ drives, error }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = drives
    .map((drive) => ({ ...drive, parsedDate: new Date(`${drive.drive_date}T00:00:00`) }))
    .filter((drive) => drive.is_active && !Number.isNaN(drive.parsedDate.getTime()) && drive.parsedDate >= today)
    .sort((a, b) => a.parsedDate - b.parsedDate)
    .slice(0, 4);

  return (
    <Panel className="p-5 sm:p-6">
      <PanelHeading
        eyebrow="What's Next"
        title="Upcoming campus drives"
        icon={CalendarDays}
        action={
          <Link to="/admin/drives" className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-900">
            All drives <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      {error ? (
        <p role="status" className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{error}</p>
      ) : upcoming.length ? (
        <div className="mt-4 divide-y divide-slate-100">
          {upcoming.map((drive) => (
            <div key={drive.id} className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
              <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-teal-600 text-white shadow-sm">
                <span className="text-base font-extrabold leading-none">
                  {drive.parsedDate.toLocaleDateString(undefined, { day: '2-digit' })}
                </span>
                <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-100">
                  {drive.parsedDate.toLocaleDateString(undefined, { month: 'short' })}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800">{drive.title}</p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {drive.location || drive.drive_code || 'Campus drive'}
                </p>
              </div>
              <span className="hidden shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 sm:block">
                {drive.drive_code}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-5 flex min-h-32 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
          No upcoming active drives. Create a drive to plan your next event.
        </div>
      )}
    </Panel>
  );
}

function RecentActivityPanel({ logs, error }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <Panel className="p-5 sm:p-6">
      <PanelHeading
        eyebrow="Audit Trail"
        title="Recent activity timeline"
        icon={Activity}
        action={
          <Link to="/admin/audit-logs" className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-900">
            View logs <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />
      {error ? (
        <p role="status" className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{error}</p>
      ) : logs.length ? (
        <div className="relative mt-4 space-y-3 pl-2 before:absolute before:bottom-2 before:left-[18px] before:top-2 before:w-px before:bg-slate-200">
          {logs.slice(0, showAll ? 25 : 5).map((log, index) => {
            const meta = activityMeta[log.action] || {
              label: (log.action || 'Activity').toLowerCase().replace(/_/g, ' '),
              tone: 'bg-slate-100 text-slate-600 ring-slate-200/70',
            };
            return (
              <div key={log.id || `${log.action}-${log.created_at}-${index}`} className="relative flex items-start gap-3">
                <span className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-2 ring-white ${meta.tone}`}>
                  <Activity className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="truncate text-sm font-semibold text-slate-800">{meta.label}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {log.actor_email || 'System'}
                    {log.entity_type ? ` · ${log.entity_type}` : ''}
                  </p>
                </div>
                <span className="shrink-0 pt-1 text-[10px] font-medium text-slate-400">
                  {formatRelativeTime(log.created_at)}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-5 flex min-h-32 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
          Administrative activity will appear here.
        </div>
      )}
      {!error && logs.length > 5 && (
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="mt-4 text-xs font-bold text-teal-700 hover:text-teal-900"
        >
          {showAll ? 'Show latest 5' : `Show all ${Math.min(logs.length, 25)} loaded events`}
        </button>
      )}
    </Panel>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const initialUrlFilters = useMemo(dashboardFilterFromUrl, []);
  const analyticsCacheKey = `diaspark.dashboard.cache.${user?.id || 'anon'}.${initialUrlFilters.driveId || 'all'}.${initialUrlFilters.startDate || ''}.${initialUrlFilters.endDate || ''}`;
  const [data, setData] = useState(() => {
    try {
      const cached = sessionStorage.getItem(analyticsCacheKey);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [drives, setDrives] = useState([]);
  const [logs, setLogs] = useState([]);
  const [driveId, setDriveId] = useState(initialUrlFilters.driveId);
  const [startDate, setStartDate] = useState(initialUrlFilters.startDate);
  const [endDate, setEndDate] = useState(initialUrlFilters.endDate);
  const [loading, setLoading] = useState(() => {
    try {
      return !sessionStorage.getItem(analyticsCacheKey);
    } catch {
      return true;
    }
  });
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [chartType, setChartType] = useState('area');
  const [rangePreset, setRangePreset] = useState('30D');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [analyticsError, setAnalyticsError] = useState('');
  const [drivesError, setDrivesError] = useState('');
  const [activityError, setActivityError] = useState('');
  const [savedViews, setSavedViews] = useState(() => readDashboardStorage('diaspark.dashboard.savedViews', []));
  const [savedViewName, setSavedViewName] = useState('');
  const [selectedSavedView, setSelectedSavedView] = useState('');
  const [pinnedMetricLabels, setPinnedMetricLabels] = useState(() => readDashboardStorage('diaspark.dashboard.pinnedMetrics', []));
  const [comparison, setComparison] = useState(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState('');
  const [thresholds, setThresholds] = useState(() => readDashboardStorage('diaspark.dashboard.thresholds', {
    pending_student_approvals: 5,
    flagged_violations: 1,
    active_restrictions: 5,
  }));
  const [thresholdEditorOpen, setThresholdEditorOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [summaryCopyMessage, setSummaryCopyMessage] = useState('');

  const isRecruitmentAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'HR_ADMIN';
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    const cacheKey = `diaspark.dashboard.cache.${user?.id || 'anon'}.${driveId || 'all'}.${startDate || ''}.${endDate || ''}`;
    let hasCached = false;
    try {
      hasCached = Boolean(sessionStorage.getItem(cacheKey));
    } catch {
      hasCached = false;
    }
    if (isRefresh || hasCached) setRefreshing(true);
    else setLoading(true);
    setAnalyticsError('');

    if (startDate && endDate && startDate > endDate) {
      setAnalyticsError('The start date must be on or before the end date.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const response = await adminSystemApi.analytics({
        drive_id: driveId || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      });
      setData(response.data);
      setLastUpdated(new Date());
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(response.data));
      } catch {
        // Ignore storage quota errors
      }
    } catch (error) {
      setAnalyticsError(error.response?.data?.detail || 'Dashboard analytics could not be loaded. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [driveId, endDate, startDate, user?.id]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  // Feature: Live auto-refresh mode (every 30s)
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      void loadAnalytics(true);
    }, 30000);
    return () => clearInterval(id);
  }, [autoRefresh, loadAnalytics]);

  useEffect(() => {
    let active = true;
    if (!isRecruitmentAdmin) return () => { active = false; };

    drivesApi.list()
      .then((res) => { if (active) setDrives(res.data || []); })
      .catch((err) => { if (active) setDrivesError(err.response?.data?.detail || 'Unable to load campus drives.'); });

    adminSystemApi.auditLogs()
      .then((res) => { if (active) setLogs(res.data || []); })
      .catch((err) => { if (active) setActivityError(err.response?.data?.detail || 'Unable to load recent activity.'); });

    return () => { active = false; };
  }, [isRecruitmentAdmin]);

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const trend = charts.recruitment_trend || [];
  const driveData = charts.drive_participation || [];
  const collegePerformance = charts.college_performance || [];
  const hiringFunnel = charts.hiring_funnel || [];
  const scoreDistribution = charts.score_distribution || [];
  const branchBreakdown = charts.branch_breakdown || [];
  const topPerformers = charts.top_performers || [];
  const examHealth = charts.exam_health || [];

  const evaluatedCount = (Number(kpis.passed_students) || 0) + (Number(kpis.failed_students) || 0);
  const passRate = evaluatedCount ? ((Number(kpis.passed_students) || 0) / evaluatedCount) * 100 : 0;
  const assignedCount =
    (Number(kpis.pending_examinations) || 0) +
    (Number(kpis.ongoing_examinations) || 0) +
    (Number(kpis.submitted_examinations) || 0);

  // Feature: Instant Dashboard Summary CSV Export
  const handleExportCsv = () => {
    const rows = [
      ['Section', 'Metric', 'Value'],
      ['KPI', 'Total Candidates', kpis.total_students ?? 0],
      ['KPI', 'Active Colleges', kpis.total_colleges ?? 0],
      ['KPI', 'Active Drives', kpis.active_drives ?? 0],
      ['KPI', 'Total Examinations', kpis.total_examinations ?? 0],
      ['KPI', 'Published Examinations', kpis.published_examinations ?? 0],
      ['KPI', 'In Progress Attempts', kpis.ongoing_examinations ?? 0],
      ['KPI', 'Submitted Assignments', kpis.submitted_examinations ?? 0],
      ['KPI', 'Pending Assignments', kpis.pending_examinations ?? 0],
      ['KPI', 'Passed Students', kpis.passed_students ?? 0],
      ['KPI', 'Failed Students', kpis.failed_students ?? 0],
      ['KPI', 'Pass Rate (%)', passRate.toFixed(1)],
      ['KPI', 'Shortlisted For Interview', kpis.shortlisted_for_interview ?? 0],
      ['KPI', 'Selected Candidates', kpis.selected_candidates ?? 0],
      ['KPI', 'Active Restrictions', kpis.active_restrictions ?? 0],
      ['KPI', 'Flagged Violations', kpis.flagged_violations ?? 0],
      ...hiringFunnel.map((s) => ['Funnel', s.stage, s.count]),
      ...scoreDistribution.map((b) => ['Score Distribution', b.band, b.count]),
      ...branchBreakdown.map((br) => ['Branch Breakdown', br.branch, `${br.students} (Avg CGPA ${br.avg_cgpa})`]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `diaspark-dashboard-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const dateInputValue = (date) => {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 10);
  };

  const applyDatePreset = (days) => {
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - days + 1);
    setStartDate(dateInputValue(start));
    setEndDate(dateInputValue(end));
  };

  const saveCurrentView = () => {
    const name = savedViewName.trim();
    if (!name) return;
    const nextViews = [
      ...savedViews.filter((view) => view.name.toLowerCase() !== name.toLowerCase()),
      { name, driveId, startDate, endDate },
    ];
    setSavedViews(nextViews);
    window.localStorage.setItem('diaspark.dashboard.savedViews', JSON.stringify(nextViews));
    setSelectedSavedView(name);
    setSavedViewName('');
  };

  const applySavedView = (name) => {
    const view = savedViews.find((item) => item.name === name);
    if (!view) return;
    setDriveId(view.driveId || '');
    setStartDate(view.startDate || '');
    setEndDate(view.endDate || '');
  };

  const shareCurrentFilters = async () => {
    const url = new URL(window.location.href);
    url.search = '';
    if (driveId) url.searchParams.set('drive', driveId);
    if (startDate) url.searchParams.set('from', startDate);
    if (endDate) url.searchParams.set('to', endDate);
    try {
      await navigator.clipboard.writeText(url.toString());
      setShareMessage('Filtered dashboard link copied.');
    } catch {
      setShareMessage('Clipboard access was denied. Copy the dashboard URL from your browser address bar.');
    }
  };

  const comparePreviousPeriod = async () => {
    const today = new Date();
    const currentEnd = endDate ? new Date(`${endDate}T00:00:00`) : new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const currentStart = startDate ? new Date(`${startDate}T00:00:00`) : new Date(currentEnd.getTime());
    if (!startDate) currentStart.setDate(currentStart.getDate() - 29);
    if (Number.isNaN(currentStart.getTime()) || Number.isNaN(currentEnd.getTime()) || currentStart > currentEnd) {
      setComparisonError('Choose a valid date range before comparing periods.');
      setComparison(null);
      return;
    }
    const days = Math.floor((currentEnd - currentStart) / 86400000) + 1;
    const previousEnd = new Date(currentStart);
    previousEnd.setDate(previousEnd.getDate() - 1);
    const previousStart = new Date(previousEnd);
    previousStart.setDate(previousStart.getDate() - days + 1);
    setComparisonLoading(true);
    setComparisonError('');
    try {
      const response = await adminSystemApi.analytics({
        drive_id: driveId || undefined,
        start_date: dateInputValue(previousStart),
        end_date: dateInputValue(previousEnd),
      });
      setComparison({
        previous: response.data?.kpis || {},
        current: kpis,
        currentRange: `${dateInputValue(currentStart)} – ${dateInputValue(currentEnd)}`,
        previousRange: `${dateInputValue(previousStart)} – ${dateInputValue(previousEnd)}`,
      });
    } catch (error) {
      setComparisonError(error.response?.data?.detail || 'Unable to load previous-period analytics.');
      setComparison(null);
    } finally {
      setComparisonLoading(false);
    }
  };

  const togglePinnedMetric = (label) => {
    const next = pinnedMetricLabels.includes(label)
      ? pinnedMetricLabels.filter((item) => item !== label)
      : [...pinnedMetricLabels, label];
    setPinnedMetricLabels(next);
    window.localStorage.setItem('diaspark.dashboard.pinnedMetrics', JSON.stringify(next));
  };

  const updateThreshold = (key, value) => {
    const next = { ...thresholds, [key]: Math.max(0, Number(value) || 0) };
    setThresholds(next);
    window.localStorage.setItem('diaspark.dashboard.thresholds', JSON.stringify(next));
  };

  const copyKpiSummary = async () => {
    const text = [
      'Diaspark hiring dashboard',
      `Candidates: ${formatCount(kpis.total_students)}`,
      `Pending approvals: ${formatCount(kpis.pending_student_approvals)}`,
      `Active drives: ${formatCount(kpis.active_drives)}`,
      `Examinations: ${formatCount(kpis.total_examinations)}`,
      `Pass rate: ${formatPercent(passRate)}`,
      `Filters: ${driveId ? `drive ${driveId}` : 'all drives'}${startDate || endDate ? `, ${startDate || 'any'} to ${endDate || 'any'}` : ''}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setSummaryCopyMessage('Summary copied.');
      window.setTimeout(() => setSummaryCopyMessage(''), 1800);
    } catch {
      setSummaryCopyMessage('Clipboard access was denied. Use Export CSV instead.');
    }
  };

  const metrics = useMemo(() => [
    {
      label: 'Candidates',
      value: formatCount(kpis.total_students),
      note: 'Registered candidates',
      badge: `${formatCount(kpis.total_colleges)} colleges`,
      icon: Users,
      gradient: 'from-emerald-600 to-teal-500',
      accentBar: 'from-emerald-500 to-teal-400',
      to: '/admin/students',
    },
    {
      label: 'Examinations',
      value: formatCount(kpis.total_examinations),
      note: isRecruitmentAdmin ? 'Total in platform' : 'Assigned scope',
      badge: `${formatCount(kpis.published_examinations ?? kpis.total_examinations)} live`,
      icon: ClipboardList,
      gradient: 'from-violet-600 to-purple-500',
      accentBar: 'from-violet-500 to-purple-400',
      to: '/admin/exams',
    },
    {
      label: 'Active Drives',
      value: formatCount(kpis.active_drives),
      note: 'Campus recruitment',
      badge: `${formatCount(kpis.shortlisted_for_interview)} shortlisted`,
      icon: BriefcaseBusiness,
      gradient: 'from-amber-500 to-orange-500',
      accentBar: 'from-amber-400 to-orange-400',
      to: '/admin/drives',
    },
    {
      label: 'In Progress',
      value: formatCount(kpis.ongoing_examinations),
      note: 'Active live sessions',
      badge: 'Live',
      icon: Activity,
      gradient: 'from-blue-600 to-cyan-500',
      accentBar: 'from-blue-500 to-cyan-400',
      to: '/admin/live-monitoring',
    },
    {
      label: 'Submissions',
      value: formatCount(kpis.submitted_examinations),
      note: `${formatCount(assignedCount)} total assigned`,
      badge: `${assignedCount ? Math.round(((Number(kpis.submitted_examinations) || 0) / assignedCount) * 100) : 0}%`,
      icon: CheckCircle2,
      gradient: 'from-green-600 to-emerald-500',
      accentBar: 'from-green-500 to-emerald-400',
      to: '/admin/results',
    },
    {
      label: 'Pass Rate',
      value: formatPercent(passRate),
      note: `${formatCount(evaluatedCount)} evaluated`,
      badge: `Avg ${formatPercent(kpis.average_percentage, 0)}`,
      icon: GraduationCap,
      gradient: 'from-slate-700 to-slate-900',
      accentBar: 'from-[#B8843F] to-amber-500',
      to: '/admin/results',
    },
  ], [
    assignedCount,
    evaluatedCount,
    isRecruitmentAdmin,
    kpis.active_drives,
    kpis.average_percentage,
    kpis.ongoing_examinations,
    kpis.published_examinations,
    kpis.shortlisted_for_interview,
    kpis.submitted_examinations,
    kpis.total_colleges,
    kpis.total_examinations,
    kpis.total_students,
    passRate,
  ]);

  const clearFilters = () => {
    setDriveId('');
    setStartDate('');
    setEndDate('');
  };

  useEffect(() => {
    setComparison(null);
    setComparisonError('');
  }, [driveId, startDate, endDate]);

  const thresholdAlerts = [
    ['pending_student_approvals', 'Pending candidate approvals', Number(kpis.pending_student_approvals) || 0],
    ['flagged_violations', 'Flagged security violations', Number(kpis.flagged_violations) || 0],
    ['active_restrictions', 'Active candidate restrictions', Number(kpis.active_restrictions) || 0],
  ].filter(([key, , count]) => Number(thresholds[key]) > 0 && count >= Number(thresholds[key]));

  if (loading && !data && !analyticsError) {
    return <Spinner label="Loading executive dashboard…" />;
  }

  const greetingHour = new Date().getHours();
  const greeting = greetingHour < 12 ? 'Good morning' : greetingHour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'Admin';

  const totalAssignments =
    (Number(kpis.pending_examinations) || 0) +
    (Number(kpis.ongoing_examinations) || 0) +
    (Number(kpis.submitted_examinations) || 0);
  const pendingPct = totalAssignments ? Math.round(((Number(kpis.pending_examinations) || 0) / totalAssignments) * 100) : 0;
  const ongoingPct = totalAssignments ? Math.round(((Number(kpis.ongoing_examinations) || 0) / totalAssignments) * 100) : 0;
  const submittedPct = totalAssignments ? Math.max(0, 100 - pendingPct - ongoingPct) : 0;
  const todayApplicants = trend.length ? Number(trend[trend.length - 1]?.registrations || 0) : 0;
  const flaggedCount = Number(kpis.flagged_violations) || 0;
  const proctorIntegrity = totalAssignments
    ? Math.max(0, Math.min(100, 100 - (flaggedCount / Math.max(1, totalAssignments)) * 10)).toFixed(1)
    : '100.0';
  const pendingReviewsCount =
    (Number(kpis.pending_student_approvals) || 0) + (Number(kpis.pending_profile_requests) || 0);

  const overviewCards = [
    {
      label: 'CANDIDATES',
      value: formatCount(kpis.total_students),
      sub: `${formatCount(kpis.total_colleges)} colleges`,
      icon: Users,
      topBar: 'bg-teal-500',
      iconBg: 'bg-teal-500 text-white',
      stroke: '#14b8a6',
      to: '/admin/students',
      points: 'M0,18 Q18,14 36,15 T72,8 T108,10',
    },
    {
      label: 'EXAMINATIONS',
      value: `${formatCount(kpis.published_examinations)} Live`,
      sub: `${formatCount(kpis.total_examinations)} Total · ${formatCount(kpis.upcoming_examinations)} Upcoming`,
      icon: ClipboardList,
      topBar: 'bg-purple-500',
      iconBg: 'bg-purple-600 text-white',
      stroke: '#9333ea',
      to: '/admin/exams',
      points: 'M0,16 Q20,16 40,12 T80,9 T108,6',
    },
    {
      label: 'ACTIVE DRIVES',
      value: formatCount(kpis.active_drives),
      sub: `${formatCount(kpis.shortlisted_for_interview)} Shortlisted`,
      icon: BriefcaseBusiness,
      topBar: 'bg-amber-500',
      iconBg: 'bg-amber-500 text-white',
      stroke: '#f59e0b',
      to: '/admin/drives',
      points: 'M0,18 Q24,18 48,14 T84,11 T108,8',
    },
    {
      label: 'IN PROGRESS',
      value: formatCount(kpis.ongoing_examinations),
      sub: 'Proctoring Active',
      icon: Activity,
      topBar: 'bg-blue-500',
      iconBg: 'bg-blue-600 text-white',
      stroke: '#2563eb',
      to: '/admin/live-monitoring',
      points: 'M0,15 Q18,12 36,16 T72,7 T108,12',
    },
    {
      label: 'SUBMISSIONS',
      value: formatCount(kpis.submitted_examinations),
      sub: `${submittedPct}% Completion`,
      icon: CheckCircle2,
      topBar: 'bg-emerald-500',
      iconBg: 'bg-emerald-600 text-white',
      stroke: '#10b981',
      to: '/admin/results',
      points: 'M0,18 Q22,15 44,12 T78,9 T108,6',
    },
    {
      label: 'PASS RATE',
      value: formatPercent(passRate),
      sub: `Avg Score: ${formatPercent(kpis.average_percentage, 0)}`,
      icon: GraduationCap,
      topBar: 'bg-indigo-600',
      iconBg: 'bg-indigo-700 text-white',
      stroke: '#4f46e5',
      to: '/admin/results',
      points: 'M0,17 Q20,13 40,14 T76,9 T108,7',
    },
  ];

  const pipelineData = [
    { name: 'Pending', value: Number(kpis.pending_examinations) || 0, color: '#f59e0b', pct: pendingPct },
    { name: 'In Progress', value: Number(kpis.ongoing_examinations) || 0, color: '#10b981', pct: ongoingPct },
    { name: 'Submitted', value: Number(kpis.submitted_examinations) || 0, color: '#2563eb', pct: submittedPct },
  ];

  return (
    <div className="dash-fade-up mx-auto max-w-[1600px] space-y-5 pb-8">
      <style>{`
        @media print {
          .dashboard-print-hide { display: none !important; }
          .dash-fade-up { max-width: none !important; padding: 0 !important; }
          .dash-fade-up section { break-inside: avoid-page; }
          body { background: white !important; print-color-adjust: exact; }
        }
      `}</style>

      {/* Top Overview Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[26px]">
              Dashboard / Overview
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
              LIVE
            </span>
            <span className="text-xs font-medium text-slate-500">Primary Recruitment Stream</span>
          </div>
        </div>

        <div className="dashboard-print-hide flex flex-col items-start gap-1.5 lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <UserCog className="h-3.5 w-3.5 text-slate-500" />
              Settings
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              Export Report
            </button>
            {isRecruitmentAdmin && (
              <Link
                to="/admin/drives"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800"
              >
                + Launch Drive
              </Link>
            )}
            <Link
              to="/admin/exams"
              className="inline-flex items-center gap-1.5 rounded-xl bg-diaspark-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-diaspark-950"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Schedule Exam
            </Link>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-emerald-700">
            <span className={`h-2 w-2 rounded-full ${autoRefresh ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'}`} />
            <span>{autoRefresh ? 'Connected • Auto-Syncing live candidate data' : 'Auto-refresh paused'}</span>
            {lastUpdated && (
              <span className="text-slate-400">
                · Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Real-Time Status Summary Strip */}
      <Panel className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
            REAL-TIME STATUS SUMMARY
          </p>
          <button
            type="button"
            onClick={() => void loadAnalytics(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Syncing…' : 'Live real-time sync'}
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Active drives', value: formatCount(kpis.active_drives), icon: BriefcaseBusiness, tone: 'bg-emerald-50 text-emerald-700' },
            { label: "Today's applicants", value: `+${formatCount(todayApplicants)}`, icon: Users, tone: 'bg-blue-50 text-blue-700' },
            { label: 'Live testing sessions', value: formatCount(kpis.ongoing_examinations), icon: Activity, tone: 'bg-rose-50 text-rose-600' },
            { label: 'Proctor integrity score', value: `${proctorIntegrity}%`, icon: ShieldCheck, tone: 'bg-emerald-50 text-emerald-700' },
            { label: 'Pending reviews', value: formatCount(pendingReviewsCount), icon: ClipboardList, tone: 'bg-amber-50 text-amber-700' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
                  <p className="text-base font-extrabold text-slate-900">{item.value}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* 6 KPI Cards Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {overviewCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className={`absolute inset-x-0 top-0 h-1 ${card.topBar}`} />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
                    {card.value}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-slate-500">{card.sub}</p>
                </div>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${card.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <svg viewBox="0 0 108 22" className="mt-3 h-5 w-full overflow-visible" fill="none">
                <path d={card.points} stroke={card.stroke} strokeWidth="2" strokeLinecap="round" />
              </svg>
            </Link>
          );
        })}
      </div>

      {/* Main Velocity Chart + Pipeline & Proctoring Column */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                RECRUITMENT VELOCITY & LIVE CANDIDATE ACTIVITY
              </p>
              <div className="mt-1.5 flex items-center gap-4 text-[11px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Candidate registrations
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-purple-600" />
                  Exam assignments
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                {['area', 'bar'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setChartType(mode)}
                    className={`rounded-md px-2.5 py-1 capitalize transition ${
                      chartType === mode ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                {[
                  { key: '7D', days: 7 },
                  { key: '30D', days: 30 },
                  { key: 'All', days: null },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setRangePreset(opt.key);
                      if (opt.days) applyDatePreset(opt.days);
                      else clearFilters();
                    }}
                    className={`rounded-md px-2.5 py-1 transition ${
                      rangePreset === opt.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {opt.key}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'area' ? (
                <AreaChart data={trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="examGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#9333ea" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#9333ea" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => v?.slice(5) || ''} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="registrations" name="Candidate Registrations" stroke="#10b981" strokeWidth={2.2} fill="url(#regGrad)" />
                  <Area type="monotone" dataKey="exam_assignments" name="Exam Assignments" stroke="#9333ea" strokeWidth={2.2} fill="url(#examGrad)" />
                </AreaChart>
              ) : (
                <BarChart data={trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => v?.slice(5) || ''} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="registrations" name="Candidate Registrations" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="exam_assignments" name="Exam Assignments" fill="#9333ea" radius={[4, 4, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Recent:
            </span>
            {logs.slice(0, 2).map((log) => (
              <span key={log.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                {log.action.replaceAll('_', ' ')} · {log.actor_email || 'System'}
              </span>
            ))}
            {!logs.length && (
              <span className="text-slate-400">Live recruitment activity will appear here.</span>
            )}
          </div>
        </Panel>

        <div className="flex flex-col gap-5 lg:col-span-4">
          <Panel className="p-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              REAL-TIME ASSESSMENT PIPELINE
            </p>
            <div className="relative mt-3 flex h-44 items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pipelineData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={72}
                    paddingAngle={3}
                  >
                    {pipelineData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-slate-900">{formatCount(totalAssignments)}</span>
                <span className="text-[11px] font-medium text-slate-500">Assignments</span>
              </div>
            </div>
            <div className="mt-2 space-y-2 text-xs">
              {pipelineData.map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </span>
                  <span className="font-bold text-slate-900">{item.pct}%</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="p-4">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <ShieldAlert className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  PROCTORING ALERTS & INTEGRITY MONITORING
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {formatCount(kpis.active_restrictions)} Active Restrictions · {formatCount(kpis.flagged_violations)} Flagged Review Required
                </p>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      {/* Collapsible Settings & Filters Drawer */}
      {settingsOpen && (
        <>
          <ActionCenterStrip kpis={kpis} isRecruitmentAdmin={isRecruitmentAdmin} />

      <Panel className="dashboard-print-hide p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-900">Operational threshold alerts</p>
            <p className="mt-0.5 text-xs text-slate-500">Personal alert levels compare against current API metrics.</p>
          </div>
          <button
            type="button"
            onClick={() => setThresholdEditorOpen((value) => !value)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {thresholdEditorOpen ? 'Hide thresholds' : 'Set thresholds'}
          </button>
        </div>
        {thresholdAlerts.length ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {thresholdAlerts.map(([key, label, count]) => (
              <li key={key} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <strong>{label}</strong>: {formatCount(count)} (threshold {formatCount(thresholds[key])})
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            No configured thresholds have been reached.
          </p>
        )}
        {thresholdEditorOpen && (
          <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
            {[
              ['pending_student_approvals', 'Pending approvals'],
              ['flagged_violations', 'Flagged violations'],
              ['active_restrictions', 'Active restrictions'],
            ].map(([key, label]) => (
              <label key={key} className="grid gap-1 text-[11px] font-semibold text-slate-600">
                {label} (0 disables)
                <input
                  type="number"
                  min="0"
                  value={thresholds[key] ?? 0}
                  onChange={(event) => updateThreshold(key, event.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
            ))}
          </div>
        )}
      </Panel>

      {/* Filters Toolbar */}
      <Panel className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900">Analytics filters</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Filter KPIs, funnel, leaderboard & charts by {isRecruitmentAdmin ? 'campus drive and ' : ''}date range.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {[7, 30, 90].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => applyDatePreset(days)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:border-emerald-300 hover:text-emerald-800"
                >
                  {days} days
                </button>
              ))}
            </div>
            {isRecruitmentAdmin && (
              <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Campus drive
                <select
                  value={driveId}
                  onChange={(e) => setDriveId(e.target.value)}
                  className="min-w-44 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium normal-case text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                >
                  <option value="">All drives</option>
                  {drives.map((drive) => (
                    <option key={drive.id} value={drive.id}>{drive.title}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              From
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium normal-case text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              To
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium normal-case text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            {(driveId || startDate || endDate) && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadAnalytics(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-diaspark-800 to-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void comparePreviousPeriod()}
              disabled={comparisonLoading}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 disabled:opacity-60"
            >
              {comparisonLoading ? 'Comparing…' : 'Compare previous period'}
            </button>
            <button
              type="button"
              onClick={() => void shareCurrentFilters()}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Copy filter link
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <select
            aria-label="Load a saved dashboard view"
            value={selectedSavedView}
            onChange={(event) => {
              setSelectedSavedView(event.target.value);
              applySavedView(event.target.value);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="">Saved dashboard views</option>
            {savedViews.map((view) => <option key={view.name} value={view.name}>{view.name}</option>)}
          </select>
          <input
            value={savedViewName}
            onChange={(event) => setSavedViewName(event.target.value)}
            aria-label="Name the current dashboard view"
            placeholder="Name current filters"
            className="w-44 rounded-lg border border-slate-200 px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={!savedViewName.trim()}
            onClick={saveCurrentView}
            className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Save view
          </button>
          {selectedSavedView && (
            <button
              type="button"
              onClick={() => {
                const nextViews = savedViews.filter((view) => view.name !== selectedSavedView);
                setSavedViews(nextViews);
                window.localStorage.setItem('diaspark.dashboard.savedViews', JSON.stringify(nextViews));
                setSelectedSavedView('');
              }}
              className="rounded-lg px-2 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              Delete saved view
            </button>
          )}
          {shareMessage && <span role="status" className="text-xs text-slate-600">{shareMessage}</span>}
          {summaryCopyMessage && <span role="status" className="text-xs text-slate-600">{summaryCopyMessage}</span>}
        </div>
      </Panel>
        </>
      )}

      {(comparisonError || comparison) && (
        <Panel className="p-4 sm:p-5">
          {comparisonError ? (
            <p role="alert" className="text-sm text-rose-700">{comparisonError}</p>
          ) : comparison && (
            <>
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">Period comparison</p>
                  <p className="text-xs text-slate-500">Current {comparison.currentRange} · Previous {comparison.previousRange}</p>
                </div>
                <button type="button" onClick={() => setComparison(null)} className="text-xs font-semibold text-slate-500 hover:text-slate-800">Dismiss</button>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {[
                  ['Candidates', 'total_students'],
                  ['Exam assignments submitted', 'submitted_examinations'],
                  ['Pending approvals', 'pending_student_approvals'],
                ].map(([label, key]) => {
                  const current = Number(comparison.current[key]) || 0;
                  const previous = Number(comparison.previous[key]) || 0;
                  const difference = current - previous;
                  return (
                    <div key={key} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs font-semibold text-slate-600">{label}</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{formatCount(current)} vs {formatCount(previous)}</p>
                      <p className={`text-xs font-semibold ${difference > 0 ? 'text-emerald-700' : difference < 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                        {difference > 0 ? '+' : ''}{formatCount(difference)} vs previous
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </Panel>
      )}

      {analyticsError && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{analyticsError}</span>
        </div>
      )}

      {/* 6 Premium KPI Cards */}
      {pinnedMetricLabels.length > 0 && (
        <section aria-label="Pinned recruitment metrics" className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-900">Pinned metrics</p>
          <div className="flex flex-wrap gap-2">
            {metrics.filter((metric) => pinnedMetricLabels.includes(metric.label)).map((metric) => (
              <span key={metric.label} className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-700 ring-1 ring-amber-200">
                {metric.label}: <strong className="text-slate-950">{metric.value}</strong>
              </span>
            ))}
          </div>
        </section>
      )}
      <section aria-label="Recruitment metrics" className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {metrics.map((metric) => (
          <MetricCard
            key={metric.label}
            {...metric}
            pinned={pinnedMetricLabels.includes(metric.label)}
            onTogglePin={() => togglePinnedMetric(metric.label)}
          />
        ))}
      </section>

      {/* Row 1: Activity Velocity + Exam Assignment Status Donut */}
      <section className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <AnalyticsPanel trend={trend} />
        </div>
        <div className="xl:col-span-4">
          <ExamStatusPanel kpis={kpis} passRate={passRate} evaluatedCount={evaluatedCount} />
        </div>
      </section>

      {/* Row 2: Feature #2 Hiring Funnel + Feature #3 Score/Branch/Drive/College Tabs */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <HiringFunnelPanel funnel={hiringFunnel} />
        </div>
        <div className="lg:col-span-6">
          <InsightsTabsPanel
            scoreDistribution={scoreDistribution}
            branchBreakdown={branchBreakdown}
            driveParticipation={driveData}
            collegePerformance={collegePerformance}
          />
        </div>
      </section>

      {/* Row 3: Feature #4 Live Exam Health Matrix + Feature #5 Top Performers Leaderboard */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ExamHealthMatrixPanel exams={examHealth} />
        </div>
        <div className="lg:col-span-5">
          <TopPerformersPanel performers={topPerformers} />
        </div>
      </section>

      {/* Row 4: Upcoming Drives & Audit Timeline */}
      {isRecruitmentAdmin && (
        <section className="grid gap-5 xl:grid-cols-2">
          <UpcomingDrivesPanel drives={drives} error={drivesError} />
          <RecentActivityPanel logs={logs} error={activityError} />
        </section>
      )}

      {/* Bottom Executive Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/70 bg-gradient-to-r from-emerald-50 via-white to-amber-50/60 px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-diaspark-900 text-emerald-300 shadow-sm">
            <ArrowUpRight className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">Keep your hiring pipeline moving</p>
            <p className="text-xs text-slate-500">
              Review results, clear pending approvals, or export a multi-sheet Excel recruitment workbook.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {isRecruitmentAdmin && (
            <Link
              to="/admin/reports"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Excel Reports
            </Link>
          )}
          <Link
            to="/admin/results"
            className="inline-flex items-center gap-1.5 rounded-xl bg-diaspark-800 px-4 py-2 text-xs font-bold text-white transition hover:bg-diaspark-900"
          >
            Review results <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

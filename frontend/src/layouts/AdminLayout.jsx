import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  Bell,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  UserCog,
  Users,
  Briefcase,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DiasparkSidebarLogo } from '../components/DiasparkLogo';
import api from '../services/api';
import { adminSystemApi } from '../services/endpoints';
import { useMonitoringWebSocket } from '../hooks/useWebSocket';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [liveBadges, setLiveBadges] = useState({ pendingUsers: 0, ongoingExams: 0, alerts: 0 });
  const [dbHealth, setDbHealth] = useState({ ok: true, latencyMs: null });
  const [liveToast, setLiveToast] = useState(null);

  const role = user?.role;
  const isAdminOrSuper = role === 'SUPER_ADMIN' || role === 'HR_ADMIN';
  const { events: wsEvents, connected: wsConnected } = useMonitoringWebSocket(isAdminOrSuper);

  useEffect(() => {
    let active = true;
    const fetchStatus = async () => {
      try {
        const t0 = performance.now();
        await api.get('/ready');
        const ms = Math.round(performance.now() - t0);
        if (active) setDbHealth({ ok: true, latencyMs: ms });
      } catch {
        if (active) setDbHealth({ ok: false, latencyMs: null });
      }
      try {
        const res = await adminSystemApi.analytics();
        const k = res.data?.kpis || {};
        if (active) {
          setLiveBadges({
            pendingUsers: (Number(k.pending_student_approvals) || 0) + (Number(k.pending_profile_requests) || 0),
            ongoingExams: Number(k.ongoing_examinations) || 0,
            alerts: (Number(k.flagged_violations) || 0) + (Number(k.active_restrictions) || 0),
          });
        }
      } catch {
        // Ignore background badge errors
      }
    };
    void fetchStatus();
    const id = setInterval(fetchStatus, 60000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!wsEvents.length) return;
    const latest = wsEvents[0];
    setLiveToast({
      id: Date.now(),
      title: latest.student_name || 'Candidate Alert',
      detail: `${(latest.event_type || 'EVENT').replaceAll('_', ' ')} (${latest.severity || 'INFO'})`,
      severity: latest.severity || 'INFO',
    });
    if (latest.severity === 'HIGH' || latest.severity === 'CRITICAL' || latest.severity === 'WARNING') {
      setLiveBadges((prev) => ({ ...prev, alerts: prev.alerts + 1 }));
    }
    const timer = setTimeout(() => setLiveToast(null), 6000);
    return () => clearTimeout(timer);
  }, [wsEvents]);

  const navItems = [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ...(isAdminOrSuper
      ? [
          {
            to: '/admin/students',
            label: 'User Management',
            icon: Users,
            badge: liveBadges.pendingUsers,
            badgeTone: 'bg-amber-400/20 text-amber-200',
          },
          { to: '/admin/colleges', label: 'Colleges', icon: Building2 },
          { to: '/admin/drives', label: 'Campus Drives', icon: Briefcase },
        ]
      : []),
    ...(role === 'SUPER_ADMIN'
      ? [{ to: '/admin/employees', label: 'Admin Management', icon: UserCog }]
      : []),
    {
      to: '/admin/exams',
      label: 'Exam Management',
      icon: ClipboardCheck,
      badge: liveBadges.ongoingExams,
      badgeTone: 'bg-sky-400/20 text-sky-200',
    },
    { to: '/admin/security', label: 'Proctoring Settings', icon: Shield },
    { to: '/admin/results', label: 'Results', icon: Award },
    ...(isAdminOrSuper
      ? [
          {
            to: '/admin/live-monitoring',
            label: 'Proctoring Management',
            icon: Activity,
            badge: liveBadges.alerts,
            badgeTone: 'bg-rose-400/25 text-rose-200',
          },
          { to: '/admin/reports', label: 'Excel Reports', icon: FileSpreadsheet },
          { to: '/admin/interviews', label: 'Interview Management', icon: CalendarClock },
          { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileText },
        ]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-diaspark-800 bg-diaspark-900">
      <div className="border-b border-white/10 px-4 py-4">
        <DiasparkSidebarLogo variant="dark" />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map(({ to, label, icon: Icon, badge, badgeTone }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-diaspark-600 text-white shadow-sm'
                  : 'text-diaspark-100 hover:bg-diaspark-800 hover:text-white'
              }`
            }
          >
            <span className="flex min-w-0 items-center gap-3">
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </span>
            {badge > 0 && (
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeTone || 'bg-white/15 text-white'}`}>
                {badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 rounded-lg bg-white/10 px-3 py-2">
          <p className="truncate text-xs font-semibold text-white">{user?.full_name}</p>
          <p className="truncate text-[11px] text-diaspark-200">
            {user?.role === 'SUPER_ADMIN'
              ? 'Super Admin'
              : user?.role === 'EXAMINER'
              ? 'Examiner'
              : 'Admin / HR'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-red-200 hover:bg-red-900/60 transition"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-layout flex bg-slate-50/70">
      {/* Desktop Sidebar */}
      <aside className="hidden h-full w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-diaspark-50 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-diaspark-700">
              <span className="h-2 w-2 rounded-full bg-diaspark-600" />
              Diaspark Pvt. Ltd. — Recruitment Administration
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
                dbHealth.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              }`}
              title="Live API & Database status"
            >
              <span className={`h-1.5 w-1.5 rounded-full ${dbHealth.ok ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              {dbHealth.ok
                ? `DB Ready${dbHealth.latencyMs !== null ? ` · ${dbHealth.latencyMs}ms` : ''}`
                : 'DB Offline'}
            </span>
            {isAdminOrSuper && (
              <span
                className={`hidden items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold md:inline-flex ${
                  wsConnected ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                <Bell className="h-3 w-3" />
                {wsConnected ? 'WS Live' : 'WS Idle'}
              </span>
            )}
            <div className="hidden text-xs text-slate-500 sm:block">{user?.email}</div>
          </div>
        </header>

        {liveToast && (
          <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-rose-200 bg-white p-3.5 shadow-xl">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <Bell className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900">{liveToast.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-600">{liveToast.detail}</p>
              <button
                type="button"
                onClick={() => {
                  setLiveToast(null);
                  navigate('/admin/live-monitoring');
                }}
                className="mt-1.5 text-[11px] font-bold text-emerald-700 hover:underline"
              >
                Open Live Monitoring →
              </button>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

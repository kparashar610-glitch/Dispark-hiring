import React, { useEffect, useMemo, useState } from 'react';
import { Clipboard, Download, Eye, History, KeyRound, Pencil, Plus, Search } from 'lucide-react';
import { adminSystemApi, examsApi } from '../services/endpoints';
import { Badge, Button, Card, Modal, PageHeader, Spinner, StatCard } from '../components/UI';
import { downloadCsv } from '../utils/dataTable';

const initialForm = {
  full_name: '',
  email: '',
  mobile: '',
  employee_code: '',
  department: 'Talent Acquisition',
  role: 'HR_ADMIN',
  designation: 'Technical Panelist',
  expertise_areas: 'Python, SQL',
  account_status: 'ACTIVE',
  assigned_exam_ids: [],
  password: '',
};

function relativeTime(isoStr) {
  if (!isoStr) return '—';
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null); // null = create mode
  const [form, setForm] = useState(initialForm);
  const [errorMsg, setErrorMsg] = useState('');

  // Feature 2: Search & role filter
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [sortByName, setSortByName] = useState(true);

  // Feature 5: Reset password modal
  const [resetPwdEmployee, setResetPwdEmployee] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');
  const [resetting, setResetting] = useState('');

  // Feature 3: last_login_at — now returned by GET /admin/employees
  const [employeeDetails, setEmployeeDetails] = useState({}); // { id: { last_login_at, assigned_exams } }
  const [detailErrors, setDetailErrors] = useState({});
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [pageError, setPageError] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loginFilter, setLoginFilter] = useState('');
  const [loginSort, setLoginSort] = useState(false);
  const [emailDomainFilter, setEmailDomainFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [profileEmployee, setProfileEmployee] = useState(null);
  const [auditEmployee, setAuditEmployee] = useState(null);
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');

  const load = () => {
    setLoading(true);
    setPageError('');
    Promise.all([adminSystemApi.employees(), examsApi.list()])
      .then(([empRes, examRes]) => {
        const list = empRes.data || [];
        setEmployees(list);
        setExams(examRes.data || []);
        // Seed details directly from list payload to avoid N+1 per-examiner fetches
        const seeded = {};
        for (const emp of list) {
          if (emp.role === 'EXAMINER' || emp.last_login_at !== undefined) {
            seeded[emp.id] = {
              ...emp,
              last_login_at: emp.last_login_at ?? null,
              assigned_exams: emp.assigned_exams ?? [],
            };
          }
        }
        setEmployeeDetails((prev) => ({ ...prev, ...seeded }));
      })
      .catch((err) => setPageError(err.response?.data?.detail || 'Could not load employee and examination data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  // Load full detail on demand (e.g. when expanding a row not yet hydrated)
  const loadDetail = async (emp) => {
    if (employeeDetails[emp.id]?.mobile !== undefined) return;
    try {
      const res = await adminSystemApi.getEmployee(emp.id);
      setEmployeeDetails((prev) => ({ ...prev, [emp.id]: res.data }));
      setDetailErrors((prev) => ({ ...prev, [emp.id]: '' }));
    } catch (err) {
      setDetailErrors((prev) => ({
        ...prev,
        [emp.id]: err.response?.data?.detail || 'Could not load employee details.',
      }));
    }
  };

  const departments = useMemo(
    () => [...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort(),
    [employees]
  );
  const loadDirectoryDetails = async () => {
    setDirectoryLoading(true);
    setPageError('');
    const missing = employees.filter((employee) => !employeeDetails[employee.id]);
    const results = await Promise.all(missing.map(async (employee) => {
      try {
        const response = await adminSystemApi.getEmployee(employee.id);
        return { id: employee.id, data: response.data };
      } catch (err) {
        return { id: employee.id, error: err.response?.data?.detail || 'Could not load employee details.' };
      }
    }));
    setEmployeeDetails((prev) => ({
      ...prev,
      ...Object.fromEntries(results.filter((item) => item.data).map((item) => [item.id, item.data])),
    }));
    setDetailErrors((prev) => ({
      ...prev,
      ...Object.fromEntries(results.filter((item) => item.error).map((item) => [item.id, item.error])),
    }));
    const failures = results.filter((item) => item.error).length;
    if (failures) setPageError(`Could not load details for ${failures} employee${failures === 1 ? '' : 's'}. Try again.`);
    setDirectoryLoading(false);
  };

  // Feature 2: search, role, department, status, activity, expertise and scope filters.
  const filtered = useMemo(() => {
    return employees.filter((emp) => {
      const q = search.toLowerCase();
      const detail = employeeDetails[emp.id];
      const loginDate = detail?.last_login_at ? new Date(detail.last_login_at) : null;
      const loginAge = loginDate && !Number.isNaN(loginDate.getTime())
        ? Date.now() - loginDate.getTime()
        : null;
      const matchSearch =
        !q ||
        String(emp.full_name || '').toLowerCase().includes(q) ||
        String(emp.email || '').toLowerCase().includes(q) ||
        (emp.employee_code || '').toLowerCase().includes(q);
      const matchRole = !roleFilter || emp.role === roleFilter;
      const matchDepartment = !departmentFilter || emp.department === departmentFilter;
      const matchStatus = !statusFilter || (statusFilter === 'ACTIVE' ? emp.is_active : !emp.is_active);
      const matchLogin = !loginFilter
        || (loginFilter === 'NEVER' && detail && !detail.last_login_at)
        || (loginFilter === 'RECENT' && loginAge !== null && loginAge <= 30 * 24 * 60 * 60 * 1000)
        || (loginFilter === 'STALE' && loginAge !== null && loginAge > 30 * 24 * 60 * 60 * 1000);
      const emailDomain = String(emp.email || '').split('@')[1]?.toLowerCase() || '';
      const matchEmailDomain = !emailDomainFilter || emailDomain.includes(emailDomainFilter.trim().toLowerCase());
      const assignedCount = detail?.assigned_exams?.length || 0;
      const matchScope = !scopeFilter
        || (scopeFilter === 'ASSIGNED' && emp.role === 'EXAMINER' && assignedCount > 0)
        || (scopeFilter === 'UNASSIGNED' && emp.role === 'EXAMINER' && assignedCount === 0);
      return matchSearch && matchRole && matchDepartment && matchStatus && matchLogin && matchEmailDomain && matchScope;
    }).sort((a, b) => sortByName
      ? String(a.full_name).localeCompare(String(b.full_name))
      : String(b.full_name).localeCompare(String(a.full_name)))
      .sort((a, b) => {
        if (!loginSort) return 0;
        const aTime = employeeDetails[a.id]?.last_login_at ? new Date(employeeDetails[a.id].last_login_at).getTime() : 0;
        const bTime = employeeDetails[b.id]?.last_login_at ? new Date(employeeDetails[b.id].last_login_at).getTime() : 0;
        return bTime - aTime;
      });
  }, [employees, employeeDetails, search, roleFilter, sortByName, departmentFilter, statusFilter, loginFilter, loginSort, emailDomainFilter, scopeFilter]);

  const openCreate = () => {
    setEditingEmployee(null);
    setForm(initialForm);
    setErrorMsg('');
    setModalOpen(true);
  };

  // Feature 1: open edit modal
  const openEdit = (emp) => {
    setEditingEmployee(emp);
    setForm({
      full_name: emp.full_name || '',
      email: emp.email || '',
      mobile: employeeDetails[emp.id]?.mobile || '',
      employee_code: emp.employee_code || '',
      department: emp.department || '',
      role: emp.role,
      designation: employeeDetails[emp.id]?.designation || 'Technical Panelist',
      expertise_areas: employeeDetails[emp.id]?.expertise_areas || '',
      account_status: emp.account_status || 'ACTIVE',
      assigned_exam_ids: [],
      password: '',
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      if (editingEmployee) {
        // Feature 1: edit via PATCH
        await adminSystemApi.updateEmployee(editingEmployee.id, {
          full_name: form.full_name,
          mobile: form.mobile,
          employee_code: form.employee_code,
          department: form.department,
          designation: form.designation,
          expertise_areas: form.expertise_areas,
          account_status: form.account_status,
        });
      } else {
        await adminSystemApi.createEmployee(form);
      }
      setModalOpen(false);
      setForm(initialForm);
      setEditingEmployee(null);
      setEmployeeDetails({});
      load();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Could not save account.');
    }
  };

  const toggleActive = async (emp) => {
    try {
      await adminSystemApi.toggleEmployee(emp.id, !emp.is_active);
      load();
    } catch (err) {
      setPageError(err.response?.data?.detail || `Could not update ${emp.full_name}'s account status.`);
    }
  };

  const showProfile = async (employee) => {
    setProfileEmployee(employee);
    if (!employeeDetails[employee.id]) await loadDetail(employee);
  };

  const showAuditHistory = async (employee) => {
    setAuditEmployee(employee);
    setAuditEntries([]);
    setAuditError('');
    setAuditLoading(true);
    try {
      const response = await adminSystemApi.auditLogs();
      setAuditEntries((response.data || []).filter(
        (entry) => String(entry.entity_id) === String(employee.id)
          || String(entry.actor_email || '').toLowerCase() === String(employee.email).toLowerCase()
      ));
    } catch (err) {
      setAuditError(err.response?.data?.detail || 'Could not load employee audit history.');
    } finally {
      setAuditLoading(false);
    }
  };

  const copyValue = async (value, label) => {
    try {
      await navigator.clipboard.writeText(String(value || ''));
      setCopyMessage(`${label} copied.`);
    } catch {
      setCopyMessage(`Could not copy ${label.toLowerCase()}. Check browser clipboard permissions.`);
    }
    window.setTimeout(() => setCopyMessage(''), 3000);
  };

  // Feature 5: reset password
  const handleResetPassword = async () => {
    if (!resetPwdEmployee || !newPassword) return;
    setResetting(true);
    setResetMsg('');
    try {
      await adminSystemApi.resetEmployeePassword(resetPwdEmployee.id, newPassword);
      setResetMsg('Password reset successfully. All active sessions have been revoked.');
    } catch (err) {
      setResetMsg(err.response?.data?.detail || 'Could not reset password.');
    } finally {
      setResetting(false);
    }
  };

  const exportEmployees = () => {
    downloadCsv('admin-staff.csv', filtered.map((employee) => ({
      Employee_Code: employee.employee_code || '',
      Name: employee.full_name,
      Email: employee.email,
      Department: employee.department || '',
      Role: employee.role,
      Status: employee.account_status || (employee.is_active ? 'ACTIVE' : 'INACTIVE'),
      Last_Login: employeeDetails[employee.id]?.last_login_at || '',
    })));
  };

  const exportSelectedEmployees = () => {
    const chosen = employees.filter((employee) => selectedIds.includes(employee.id));
    downloadCsv('selected-admin-staff.csv', chosen.map((employee) => ({
      Employee_Code: employee.employee_code || '',
      Name: employee.full_name,
      Email: employee.email,
      Department: employee.department || '',
      Role: employee.role,
      Status: employee.account_status || (employee.is_active ? 'ACTIVE' : 'INACTIVE'),
      Last_Login: employeeDetails[employee.id]?.last_login_at || '',
      Assigned_Exams: (employeeDetails[employee.id]?.assigned_exams || []).map((exam) => exam.exam_code).join('; '),
    })));
  };

  if (loading) return <Spinner label="Loading Admin & Staff accounts..." />;

  return (
    <div>
      <PageHeader
        title="Admin Management"
        subtitle="Super Admin only: Create and manage Admin, Examiner, Interviewer, and Super Admin accounts."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={exportEmployees} disabled={filtered.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Admin / Staff
            </Button>
          </div>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Staff" value={employees.length} hint="Admin and staff accounts" />
        <StatCard label="Active" value={employees.filter((employee) => employee.is_active).length} hint="Enabled accounts" tone="emerald" />
        <StatCard label="Examiners" value={employees.filter((employee) => employee.role === 'EXAMINER').length} hint="Exam assignment roles" tone="amber" />
        <StatCard label="Filtered" value={filtered.length} hint="Matching current view" tone="slate" />
      </div>

      {pageError && <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><span>{pageError}</span><Button variant="outline" size="sm" onClick={load}>Retry</Button></div>}
      {copyMessage && <p role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{copyMessage}</p>}

      {/* Feature 2: Search + Role filter */}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, email, emp code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Roles</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="HR_ADMIN">Admin (HR)</option>
          <option value="EXAMINER">Examiner</option>
          <option value="INTERVIEWER">Interviewer</option>
        </select>
        <Button variant="outline" onClick={() => setSortByName((value) => !value)}>
          Sort {sortByName ? 'A–Z' : 'Z–A'}
        </Button>
        <select value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter by department">
          <option value="">All Departments</option>
          {departments.map((department) => <option key={department} value={department}>{department}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter by account status">
          <option value="">All Account Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <select value={loginFilter} onChange={(e) => { setLoginFilter(e.target.value); if (e.target.value) loadDirectoryDetails(); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter by sign-in activity">
          <option value="">All Sign-in Activity</option>
          <option value="NEVER">Never signed in</option>
          <option value="RECENT">Signed in within 30 days</option>
          <option value="STALE">Last sign-in over 30 days ago</option>
        </select>
        <Button variant="outline" onClick={() => { setLoginSort((value) => !value); loadDirectoryDetails(); }} title="Sort by most recent sign-in">
          {loginSort ? 'Sort by name' : 'Sort by last sign-in'}
        </Button>
        <div className="flex min-w-[220px] flex-1 gap-2">
          <input value={emailDomainFilter} onChange={(e) => setEmailDomainFilter(e.target.value)} placeholder="Filter by email domain..." className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <select value={scopeFilter} onChange={(e) => setScopeFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter examiner assignment scope">
          <option value="">All Examiner Scopes</option>
          <option value="ASSIGNED">Examiners with exams</option>
          <option value="UNASSIGNED">Examiners without exams</option>
        </select>
        {selectedIds.length > 0 && (
          <Button variant="secondary" onClick={exportSelectedEmployees}>
            <Download className="h-4 w-4" /> Export Selected ({selectedIds.length})
          </Button>
        )}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-diaspark-50/70 text-xs font-semibold uppercase text-diaspark-900">
                <th className="px-3 py-3"><input type="checkbox" aria-label="Select all matching employees" checked={filtered.length > 0 && filtered.every((emp) => selectedIds.includes(emp.id))} onChange={(e) => setSelectedIds((prev) => e.target.checked ? [...new Set([...prev, ...filtered.map((emp) => emp.id)])] : prev.filter((id) => !filtered.some((emp) => emp.id === id)))} /></th>
                <th className="px-4 py-3">Emp Code</th>
                <th className="px-4 py-3">Name & Email</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Role</th>
                {/* Feature 3 */}
                <th className="px-4 py-3">Last Login</th>
                {/* Feature 4 */}
                <th className="px-4 py-3">Exam Scope</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((emp) => {
                const detail = employeeDetails[emp.id];
                return (
                  <tr key={emp.id}>
                    <td className="px-3 py-3"><input type="checkbox" aria-label={`Select ${emp.full_name}`} checked={selectedIds.includes(emp.id)} onChange={(e) => setSelectedIds((prev) => e.target.checked ? [...prev, emp.id] : prev.filter((id) => id !== emp.id))} /></td>
                    <td className="px-4 py-3 font-semibold text-diaspark-800">{emp.employee_code || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{emp.full_name}</div>
                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        <span>{emp.email}</span>
                        <button type="button" className="rounded p-1 hover:bg-slate-100" title="Copy email address" aria-label={`Copy ${emp.full_name}'s email`} onClick={() => copyValue(emp.email, 'Email')}><Clipboard className="h-3 w-3" /></button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{emp.department || '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={emp.role === 'SUPER_ADMIN' ? 'amber' : 'green'}>
                        {emp.role === 'HR_ADMIN' ? 'ADMIN' : emp.role}
                      </Badge>
                    </td>
                    {/* Feature 3: last login */}
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {detail ? relativeTime(detail.last_login_at) : '—'}
                    </td>
                    {/* Feature 4: examiner scope */}
                    <td className="px-4 py-3">
                      {emp.role === 'EXAMINER' && detail?.assigned_exams?.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {detail.assigned_exams.map((ex) => (
                            <span key={ex.exam_id} className="rounded-full bg-diaspark-100 px-2 py-0.5 text-[11px] font-semibold text-diaspark-800">
                              {ex.exam_code}
                            </span>
                          ))}
                        </div>
                      ) : emp.role === 'EXAMINER' ? (
                        <span className="text-xs text-slate-400">No exams</span>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={emp.is_active ? 'green' : 'red'}>
                        {emp.account_status || (emp.is_active ? 'ACTIVE' : 'INACTIVE')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Feature 1: Edit */}
                        <Button variant="ghost" size="sm" onClick={() => openEdit(emp)} title="Edit employee">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => showProfile(emp)} title="View employee profile">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => showAuditHistory(emp)} title="View employee audit history">
                          <History className="h-3.5 w-3.5" />
                        </Button>
                        {/* Feature 5: Reset Password */}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => { setResetPwdEmployee(emp); setNewPassword(''); setResetMsg(''); }}
                          title="Reset password"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => toggleActive(emp)}>
                          {emp.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-slate-500">
                    No employees match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={Boolean(profileEmployee)} onClose={() => setProfileEmployee(null)} title={`Employee Profile — ${profileEmployee?.full_name || ''}`} maxWidth="max-w-2xl">
        {profileEmployee && (() => {
          const detail = employeeDetails[profileEmployee.id];
          return detail ? (
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div><p className="text-xs text-slate-500">Name</p><p className="font-semibold">{detail.full_name}</p></div>
              <div><p className="text-xs text-slate-500">Email</p><p className="font-semibold">{detail.email}</p></div>
              <div><p className="text-xs text-slate-500">Employee code</p><p>{detail.employee_code || '—'}</p></div>
              <div><p className="text-xs text-slate-500">Mobile</p><p>{detail.mobile || '—'}</p></div>
              <div><p className="text-xs text-slate-500">Department / role</p><p>{detail.department || '—'} · {detail.role}</p></div>
              <div><p className="text-xs text-slate-500">Last sign-in</p><p>{detail.last_login_at ? new Date(detail.last_login_at).toLocaleString() : 'Never signed in'}</p></div>
              <div className="sm:col-span-2"><p className="text-xs text-slate-500">Assigned examination scope</p><p>{detail.assigned_exams?.length ? detail.assigned_exams.map((exam) => `${exam.exam_code} — ${exam.title}`).join(', ') : 'No examinations assigned'}</p></div>
              {detailErrors[profileEmployee.id] && <p role="alert" className="sm:col-span-2 text-sm text-red-700">{detailErrors[profileEmployee.id]}</p>}
            </div>
          ) : <p role="status" className="text-sm text-slate-600">{detailErrors[profileEmployee.id] || 'Loading profile details…'}</p>;
        })()}
      </Modal>

      <Modal open={Boolean(auditEmployee)} onClose={() => setAuditEmployee(null)} title={`Recent Audit History — ${auditEmployee?.full_name || ''}`} maxWidth="max-w-2xl">
        {auditLoading ? <p role="status" className="text-sm text-slate-600">Loading audit history…</p>
          : auditError ? <p role="alert" className="text-sm text-red-700">{auditError}</p>
            : auditEntries.length ? <div className="max-h-80 space-y-2 overflow-y-auto">{auditEntries.map((entry) => <div key={entry.id} className="rounded-lg border border-slate-200 p-3 text-sm"><div className="flex justify-between gap-2"><strong>{entry.action}</strong><span className="text-xs text-slate-500">{new Date(entry.created_at).toLocaleString()}</span></div><p className="mt-1 text-xs text-slate-600">{entry.entity_type} · {entry.actor_email || 'Unknown actor'} · {entry.ip_address || 'IP unavailable'}</p></div>)}</div>
              : <p className="text-sm text-slate-600">No matching events are present in the recent audit-log window.</p>}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEmployee ? `Edit — ${editingEmployee.full_name}` : 'Create Admin / Staff Account'}
      >
        {errorMsg && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}
        <form onSubmit={handleSave} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">Full Name *</label>
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Email *</label>
            <input
              type="email"
              required
              disabled={Boolean(editingEmployee)}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Employee Code</label>
            <input
              value={form.employee_code}
              onChange={(e) => setForm({ ...form, employee_code: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Role *</label>
            <select
              disabled={Boolean(editingEmployee)}
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
            >
              <option value="HR_ADMIN">Admin (Candidates, Exams & Results)</option>
              <option value="EXAMINER">Examiner (Assigned Exams & Questions)</option>
              <option value="INTERVIEWER">Interviewer / Evaluator</option>
              <option value="SUPER_ADMIN">Super Admin (Full System Control)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Department</label>
            <input
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Account Status *</label>
            <select
              value={form.account_status}
              onChange={(e) => setForm({ ...form, account_status: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
          {(form.role === 'INTERVIEWER' || form.role === 'EXAMINER') && (
            <div>
              <label className="mb-1 block text-xs font-semibold">Designation</label>
              <input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
          {form.role === 'EXAMINER' && !editingEmployee && (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Assign Examinations (Examiner Scope)</label>
              <div className="max-h-32 overflow-y-auto rounded-lg border border-slate-200 p-2.5 space-y-1.5">
                {exams.map((ex) => (
                  <label key={ex.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={form.assigned_exam_ids.includes(ex.id)}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          assigned_exam_ids: e.target.checked
                            ? [...prev.assigned_exam_ids, ex.id]
                            : prev.assigned_exam_ids.filter((id) => id !== ex.id),
                        }))
                      }
                    />
                    {ex.exam_code} — {ex.title}
                  </label>
                ))}
              </div>
            </div>
          )}
          {!editingEmployee && (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Initial Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-500">
                Sign in with this email and password on the Admin Login tab.
              </p>
            </div>
          )}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editingEmployee ? 'Save Changes' : 'Create Account'}</Button>
          </div>
        </form>
      </Modal>

      {/* Feature 5: Reset Password Modal */}
      <Modal
        open={Boolean(resetPwdEmployee)}
        onClose={() => { setResetPwdEmployee(null); setResetMsg(''); }}
        title={`Reset Password — ${resetPwdEmployee?.full_name || ''}`}
        maxWidth="max-w-md"
      >
        <p className="mb-4 text-xs text-slate-600">
          Set a new temporary password for this account. All active sessions will be revoked immediately.
        </p>
        <div className="mb-4">
          <label className="mb-1 block text-xs font-semibold">New Password (min 6 chars)</label>
          <input
            type="password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            placeholder="Enter new password"
          />
        </div>
        {resetMsg && (
          <p className={`mb-3 rounded-lg p-3 text-xs font-medium ${resetMsg.includes('successfully') ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
            {resetMsg}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => { setResetPwdEmployee(null); setResetMsg(''); }}>
            {resetMsg ? 'Close' : 'Cancel'}
          </Button>
          {!resetMsg && (
            <Button loading={Boolean(resetting)} disabled={newPassword.length < 6} onClick={handleResetPassword}>
              Reset Password
            </Button>
          )}
        </div>
      </Modal>
    </div>
  );
}

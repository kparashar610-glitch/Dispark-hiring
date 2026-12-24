import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Filter,
  Mail,
  MapPin,
  Pencil,
  Plus,
  Search,
  Users,
  UserPlus,
} from 'lucide-react';
import { collegesApi, drivesApi, studentsApi } from '../services/endpoints';
import { adminSystemApi } from '../services/endpoints';
import { Badge, Button, Card, Modal, PageHeader, Spinner, StatCard } from '../components/UI';
import { formatDate } from '../utils/formatters';

const emptyForm = {
  title: '',
  drive_code: '',
  description: '',
  drive_date: '',
  location: 'Diaspark Indore Campus',
  eligible_branches: 'Computer Science, Information Technology',
  eligible_years: 'Final Year',
  registration_limit: 500,
  rounds_config: 'Online Aptitude Assessment, Technical Interview, HR Round',
  college_ids: [],
};

export default function CampusDrivesPage() {
  const [drives, setDrives] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [pageNotice, setPageNotice] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [driveSort, setDriveSort] = useState('date_desc');
  const [calendarView, setCalendarView] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date().toISOString().slice(0, 7));
  const [statsLoading, setStatsLoading] = useState({});
  const [statsErrors, setStatsErrors] = useState({});

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDrive, setEditingDrive] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  // Assign students modal
  const [assignModalDrive, setAssignModalDrive] = useState(null);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [assignSearch, setAssignSearch] = useState('');
  const [assignCollege, setAssignCollege] = useState('');
  const [assignBranch, setAssignBranch] = useState('');
  const [assignYear, setAssignYear] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Existing: expanded stats
  const [expandedStats, setExpandedStats] = useState({});
  const [expandedId, setExpandedId] = useState(null);

  // Existing: status filter
  const [statusFilter, setStatusFilter] = useState('all');

  // ── NEW FEATURE 1: Search bar ──────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');

  // ── NEW FEATURE 3: Export CSV loading state ───────────────────────────────
  const [exporting, setExporting] = useState(false);

  // ── NEW FEATURE 5: Registered students modal ─────────────────────────────
  const [regStudentsDrive, setRegStudentsDrive] = useState(null);
  const [regStudents, setRegStudents] = useState([]);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSearch, setRegSearch] = useState('');
  const [regBranch, setRegBranch] = useState('');
  const [regYear, setRegYear] = useState('');
  const [regStatus, setRegStatus] = useState('');

  // ─────────────────────────────────────────────────────────────────────────

  const load = () => {
    setLoading(true);
    setPageError('');
    Promise.all([drivesApi.list(), collegesApi.list(), studentsApi.list()])
      .then(([dRes, cRes, sRes]) => {
        setDrives(dRes.data || []);
        setColleges(cRes.data || []);
        setStudents(sRes.data || []);
      })
      .catch((err) => setPageError(err.response?.data?.detail || 'Could not load drives, colleges, or students.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  // ── Existing: stats panel ─────────────────────────────────────────────────
  const toggleExpand = async (drive) => {
    if (expandedId === drive.id) { setExpandedId(null); return; }
    setExpandedId(drive.id);
    if (!expandedStats[drive.id]) {
      setStatsLoading((prev) => ({ ...prev, [drive.id]: true }));
      try {
        const res = await adminSystemApi.driveStats(drive.id);
        setExpandedStats((prev) => ({ ...prev, [drive.id]: res.data }));
      } catch (err) {
        setStatsErrors((prev) => ({
          ...prev,
          [drive.id]: err.response?.data?.detail || 'Could not load drive statistics.',
        }));
        setExpandedStats((prev) => ({ ...prev, [drive.id]: { registered_count: '—', colleges: [] } }));
      }
      setStatsLoading((prev) => ({ ...prev, [drive.id]: false }));
    }
  };

  const retryDriveStats = async (drive) => {
    setStatsLoading((prev) => ({ ...prev, [drive.id]: true }));
    setStatsErrors((prev) => ({ ...prev, [drive.id]: '' }));
    try {
      const res = await adminSystemApi.driveStats(drive.id);
      setExpandedStats((prev) => ({ ...prev, [drive.id]: res.data }));
    } catch (err) {
      setStatsErrors((prev) => ({
        ...prev,
        [drive.id]: err.response?.data?.detail || 'Could not load drive statistics.',
      }));
    } finally {
      setStatsLoading((prev) => ({ ...prev, [drive.id]: false }));
    }
  };

  // ── Existing: edit ────────────────────────────────────────────────────────
  const openEdit = (drive) => {
    setEditingDrive(drive);
    setSaveError('');
    setForm({
      title: drive.title,
      drive_code: drive.drive_code,
      description: drive.description || '',
      drive_date: drive.drive_date,
      location: drive.location,
      eligible_branches: (drive.eligible_branches || []).join(', '),
      eligible_years: (drive.eligible_years || []).join(', '),
      registration_limit: drive.registration_limit || '',
      rounds_config: (drive.rounds_config || []).join(', '),
      college_ids: [],
    });
    setModalOpen(true);
  };

  const openCreate = () => {
    setEditingDrive(null);
    setSaveError('');
    setForm(emptyForm);
    setModalOpen(true);
  };

  // ── NEW FEATURE 4: Duplicate drive ────────────────────────────────────────
  const duplicateDrive = (drive) => {
    setEditingDrive(null);
    setSaveError('');
    setForm({
      title: `${drive.title} (Copy)`,
      drive_code: '',                               // must be unique — admin fills it in
      description: drive.description || '',
      drive_date: drive.drive_date,
      location: drive.location,
      eligible_branches: (drive.eligible_branches || []).join(', '),
      eligible_years: (drive.eligible_years || []).join(', '),
      registration_limit: drive.registration_limit || '',
      rounds_config: (drive.rounds_config || []).join(', '),
      college_ids: [],
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveError('');
    setSaving(true);
    const payload = {
      title: form.title,
      drive_code: form.drive_code,
      description: form.description,
      drive_date: form.drive_date,
      location: form.location,
      eligible_branches: form.eligible_branches.split(',').map((s) => s.trim()).filter(Boolean),
      eligible_years: form.eligible_years.split(',').map((s) => s.trim()).filter(Boolean),
      registration_limit: Number(form.registration_limit) || null,
      rounds_config: form.rounds_config.split(',').map((s) => s.trim()).filter(Boolean),
      college_ids: form.college_ids,
    };
    try {
      if (editingDrive) {
        await drivesApi.update(editingDrive.id, payload);
      } else {
        await drivesApi.create(payload);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setSaveError(err.response?.data?.detail || 'Could not save drive.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (drive) => {
    try {
      await drivesApi.update(drive.id, { is_active: !drive.is_active });
      load();
    } catch (err) {
      setPageError(err.response?.data?.detail || 'Could not update drive status.');
    }
  };

  // ── Assign students ────────────────────────────────────────────────────────
  const filteredAssignStudents = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    return students.filter(
      (s) =>
        (!q || [s.full_name, s.student_code, s.college_name, s.email]
          .some((value) => String(value || '').toLowerCase().includes(q))) &&
        (!assignCollege || String(s.college_id) === assignCollege) &&
        (!assignBranch || s.branch === assignBranch) &&
        (!assignYear || String(s.graduation_year || '') === assignYear) &&
        (!eligibleOnly || (
          (!assignModalDrive?.eligible_branches?.length ||
            assignModalDrive.eligible_branches.some((branch) =>
              branch.toLowerCase() === String(s.branch || '').toLowerCase())) &&
          (!assignModalDrive?.eligible_years?.length ||
            assignModalDrive.eligible_years.some((year) =>
            [s.academic_year, s.graduation_year].some((candidate) =>
              String(year).toLowerCase() === String(candidate || '').toLowerCase())))
        )),
    );
  }, [students, assignSearch, assignCollege, assignBranch, assignYear, eligibleOnly, assignModalDrive]);

  const handleAssignStudents = async () => {
    if (!assignModalDrive || selectedStudents.length === 0) return;
    setAssigning(true);
    setAssignError('');
    try {
      const response = await drivesApi.assignStudents(assignModalDrive.id, selectedStudents);
      setAssignModalDrive(null);
      setSelectedStudents([]);
      setAssignSearch('');
      setAssignCollege('');
      setAssignBranch('');
      setAssignYear('');
      setEligibleOnly(false);
      setPageNotice(`${response.data?.assigned_count ?? selectedStudents.length} student(s) newly assigned to ${assignModalDrive.title}.`);
      load();
    } catch (err) {
      setAssignError(err.response?.data?.detail || 'Could not assign selected students.');
    } finally {
      setAssigning(false);
    }
  };

  // ── NEW FEATURE 1: Search + existing status filter ────────────────────────
  const filteredDrives = useMemo(() => {
    let list = drives;
    if (statusFilter === 'active') list = list.filter((d) => d.is_active);
    if (statusFilter === 'inactive') list = list.filter((d) => !d.is_active);
    if (dateFrom) list = list.filter((d) => d.drive_date >= dateFrom);
    if (dateTo) list = list.filter((d) => d.drive_date <= dateTo);
    if (branchFilter) list = list.filter((d) =>
      (d.eligible_branches || []).some((branch) => branch.toLowerCase() === branchFilter.toLowerCase()),
    );
    if (yearFilter) list = list.filter((d) =>
      (d.eligible_years || []).some((year) => String(year).toLowerCase() === yearFilter.toLowerCase()),
    );
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.drive_code.toLowerCase().includes(q) ||
          (d.location || '').toLowerCase().includes(q),
      );
    }
    if (calendarView) list = list.filter((d) => String(d.drive_date || '').slice(0, 7) === calendarMonth);
    return [...list].sort((a, b) => {
      if (driveSort === 'date_asc') return String(a.drive_date).localeCompare(String(b.drive_date));
      if (driveSort === 'title') return String(a.title).localeCompare(String(b.title));
      if (driveSort === 'capacity') {
        const aCount = expandedStats[a.id]?.registered_count;
        const bCount = expandedStats[b.id]?.registered_count;
        return (typeof bCount === 'number' ? bCount : -1) - (typeof aCount === 'number' ? aCount : -1);
      }
      return String(b.drive_date).localeCompare(String(a.drive_date));
    });
  }, [drives, statusFilter, searchQuery, dateFrom, dateTo, branchFilter, yearFilter, driveSort, expandedStats, calendarView, calendarMonth]);

  // ── NEW FEATURE 2: Summary stat cards ─────────────────────────────────────
  const today = new Date().toISOString().slice(0, 10);
  const totalDrives = drives.length;
  const activeDrives = drives.filter((d) => d.is_active).length;
  const upcomingDrives = drives.filter((d) => d.is_active && d.drive_date >= today).length;
  const totalRegistered = Object.values(expandedStats).reduce(
    (sum, s) => sum + (typeof s.registered_count === 'number' ? s.registered_count : 0),
    0,
  );

  // ── NEW FEATURE 3: Export drives to CSV ───────────────────────────────────
  const exportCSV = () => {
    setExporting(true);
    const rows = [
      ['Drive Code', 'Title', 'Date', 'Location', 'Eligible Branches', 'Eligible Years', 'Rounds', 'Reg Limit', 'Status'],
      ...filteredDrives.map((d) => [
        d.drive_code,
        d.title,
        d.drive_date,
        d.location,
        (d.eligible_branches || []).join(' | '),
        (d.eligible_years || []).join(' | '),
        (d.rounds_config || []).join(' → '),
        d.registration_limit ?? '',
        d.is_active ? 'Active' : 'Inactive',
      ]),
    ];
    const csv = `\uFEFF${rows
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `campus-drives-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExporting(false);
  };

  const filteredRegStudents = useMemo(() => {
    const query = regSearch.trim().toLowerCase();
    return regStudents.filter((student) =>
      (!query || [student.full_name, student.student_code, student.email, student.college_name]
        .some((value) => String(value || '').toLowerCase().includes(query))) &&
      (!regBranch || student.branch === regBranch) &&
      (!regYear || String(student.graduation_year || '') === regYear) &&
      (!regStatus || student.registration_status === regStatus),
    );
  }, [regStudents, regSearch, regBranch, regYear, regStatus]);

  const exportRegisteredStudents = () => {
    if (!regStudentsDrive || !filteredRegStudents.length) return;
    const rows = [
      ['Student Code', 'Name', 'Email', 'Mobile', 'College', 'Branch', 'Graduation Year', 'Status', 'Registered At'],
      ...filteredRegStudents.map((student) => [
        student.student_code, student.full_name, student.email, student.mobile_number,
        student.college_name, student.branch, student.graduation_year,
        student.registration_status, student.registered_at,
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((value) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(regStudentsDrive.drive_code || 'drive').replace(/[^a-z0-9_-]/gi, '-')}-registered-students.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const emailParticipatingColleges = async (drive) => {
    setPageError('');
    try {
      const stats = expandedStats[drive.id] && !statsErrors[drive.id]
        ? expandedStats[drive.id]
        : (await adminSystemApi.driveStats(drive.id)).data;
      const emails = [...new Set((stats.colleges || [])
        .map((partner) => colleges.find((college) => college.id === partner.id)?.tpo_email)
        .filter(Boolean))];
      if (!emails.length) {
        setPageError('No TPO email addresses are available for this drive’s participating colleges.');
        return;
      }
      const subject = `Campus drive: ${drive.title} (${drive.drive_code})`;
      const body = `Hello,\n\nPlease find the campus drive details below:\n${drive.title}\nDate: ${drive.drive_date}\nLocation: ${drive.location}\n\nRegards`;
      window.location.href = `mailto:?bcc=${encodeURIComponent(emails.join(','))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    } catch (err) {
      setPageError(err.response?.data?.detail || 'Could not load participating college TPO contacts.');
    }
  };

  // ── NEW FEATURE 5: View registered students ───────────────────────────────
  const openRegStudents = async (drive) => {
    setRegStudentsDrive(drive);
    setRegStudents([]);
    setRegLoading(true);
    setRegError('');
    setRegSearch('');
    setRegBranch('');
    setRegYear('');
    setRegStatus('');
    try {
      const res = await drivesApi.registeredStudents(drive.id);
      setRegStudents(res.data || []);
    } catch (err) {
      setRegError(err.response?.data?.detail || 'Could not load registered students.');
    } finally {
      setRegLoading(false);
    }
  };

  if (loading) return <Spinner label="Loading campus drives..." />;

  return (
    <div>
      <PageHeader
        title="Campus Drives"
        subtitle="Organize walk-in and campus recruitment drives across partner colleges."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={load}>
              <CalendarDays className="h-4 w-4" />
              Refresh
            </Button>
            {/* NEW FEATURE 3 */}
            <Button variant="secondary" onClick={exportCSV} loading={exporting} disabled={filteredDrives.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Campus Drive
            </Button>
          </div>
        }
      />

      {pageError && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <span>{pageError}</span>
          <Button size="sm" variant="outline" onClick={load}>Retry loading data</Button>
        </div>
      )}
      {pageNotice && (
        <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {pageNotice}
        </p>
      )}

      {/* ── NEW FEATURE 2: Summary stat cards ─────────────────────────────── */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Drives" value={totalDrives} icon={Briefcase} tone="green" />
        <StatCard label="Active Drives" value={activeDrives} icon={CheckCircle2} tone="green" />
        <StatCard label="Upcoming Drives" value={upcomingDrives} icon={Calendar} tone="amber"
          hint="Active drives with future date" />
        <StatCard label="Total Registered" value={totalRegistered || '—'} icon={Users} tone="slate"
          hint={totalRegistered ? 'Across loaded drives' : 'Expand a drive to load'} />
      </div>

      {/* ── NEW FEATURE 1: Search + existing status filter ────────────────── */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by title, code, or location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        {/* Status filter tabs */}
        <div className="flex gap-2">
          {[
            { key: 'all', label: `All (${drives.length})` },
            { key: 'active', label: `Active (${drives.filter((d) => d.is_active).length})` },
            { key: 'inactive', label: `Inactive (${drives.filter((d) => !d.is_active).length})` },
          ].map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === key
                  ? 'bg-diaspark-700 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-diaspark-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          From
          <input aria-label="Drives from date" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          To
          <input aria-label="Drives through date" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </label>
        <select
          aria-label="Filter drives by eligible branch"
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
        >
          <option value="">All eligible branches</option>
          {[...new Set(drives.flatMap((drive) => drive.eligible_branches || []))].sort().map((branch) => (
            <option key={branch} value={branch}>{branch}</option>
          ))}
        </select>
        <select
          aria-label="Filter drives by eligible graduation year"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
        >
          <option value="">All eligible years</option>
          {[...new Set(drives.flatMap((drive) => drive.eligible_years || []).map(String))].sort().map((year) => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
        <select
          aria-label="Sort campus drives"
          value={driveSort}
          onChange={(e) => setDriveSort(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
        >
          <option value="date_desc">Sort: Newest drive date</option>
          <option value="date_asc">Sort: Soonest drive date</option>
          <option value="title">Sort: Title</option>
          <option value="capacity">Sort: Registered capacity (loaded)</option>
        </select>
        <Button size="sm" variant="secondary" onClick={() => setCalendarView((value) => !value)}>
          <CalendarDays className="h-3.5 w-3.5" /> {calendarView ? 'List view' : 'Month agenda'}
        </Button>
        {calendarView && (
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            Month
            <input aria-label="Calendar agenda month" type="month" value={calendarMonth} onChange={(e) => setCalendarMonth(e.target.value)} />
          </label>
        )}
        {(dateFrom || dateTo || branchFilter || yearFilter || calendarView || searchQuery || statusFilter !== 'all') && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
              setBranchFilter('');
              setYearFilter('');
              setSearchQuery('');
              setStatusFilter('all');
              setCalendarView(false);
            }}
          >
            <Filter className="h-3.5 w-3.5" /> Clear filters
          </Button>
        )}
      </div>

      {calendarView && (
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            {calendarMonth ? new Date(`${calendarMonth}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : 'Month agenda'}
          </h2>
          <div className="divide-y divide-slate-100">
            {filteredDrives.map((drive) => (
              <button
                key={drive.id}
                type="button"
                onClick={() => {
                  setCalendarView(false);
                  toggleExpand(drive);
                }}
                className="flex w-full flex-wrap items-center gap-3 py-3 text-left hover:bg-diaspark-50/50"
              >
                <span className="w-24 shrink-0 rounded-lg bg-diaspark-50 px-2 py-1 text-center text-xs font-bold text-diaspark-800">
                  {formatDate(drive.drive_date)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-slate-900">{drive.title}</span>
                  <span className="text-xs text-slate-500">{drive.drive_code} · {drive.location}</span>
                </span>
                <span className="text-xs text-slate-500">{drive.is_active ? 'Active' : 'Inactive'}</span>
              </button>
            ))}
            {!filteredDrives.length && <p className="py-6 text-center text-xs text-slate-500">No drives scheduled for this month.</p>}
          </div>
        </section>
      )}

      {/* ── Drive cards ───────────────────────────────────────────────────── */}
      {!calendarView && <div className="grid gap-4 md:grid-cols-2">
        {filteredDrives.map((d) => {
          const stats = expandedStats[d.id];
          const isExpanded = expandedId === d.id;
          const regCount = stats?.registered_count ?? null;
          const limitPct =
            d.registration_limit && typeof regCount === 'number'
              ? Math.min(100, Math.round((regCount / d.registration_limit) * 100))
              : null;

          return (
            <Card key={d.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-diaspark-700">{d.drive_code}</span>
                  <h3 className="mt-0.5 text-lg font-bold text-slate-900">{d.title}</h3>
                </div>
                <Badge tone={d.is_active ? 'green' : 'slate'}>
                  {d.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>

              {d.description && (
                <p className="mt-2 text-xs text-slate-500 line-clamp-2">{d.description}</p>
              )}

              <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-diaspark-700" />
                  {formatDate(d.drive_date)}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-diaspark-700" />
                  {d.location}
                </span>
              </div>

              {/* Eligible years */}
              {(d.eligible_years || []).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {d.eligible_years.map((y) => (
                    <Badge key={y} tone="blue">{y}</Badge>
                  ))}
                </div>
              )}

              {/* Eligible branches */}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(d.eligible_branches || []).map((b) => (
                  <Badge key={b} tone="green">{b}</Badge>
                ))}
              </div>

              {/* Expanded stats panel */}
              {isExpanded && statsLoading[d.id] && !stats && (
                <div className="mt-4 rounded-xl border border-diaspark-100 bg-diaspark-50/60 p-3">
                  <Spinner label="Loading drive statistics..." />
                </div>
              )}
              {isExpanded && stats && (
                <div className="mt-4 rounded-xl bg-diaspark-50/60 border border-diaspark-100 p-3 text-xs text-slate-700 space-y-2">
                  {statsErrors[d.id] && (
                    <div role="alert" className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-2 text-red-700">
                      <span>{statsErrors[d.id]}</span>
                      <Button size="sm" variant="outline" loading={statsLoading[d.id]} onClick={() => retryDriveStats(d)}>
                        Retry
                      </Button>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Registered Students:</span>
                    <span className="font-bold text-diaspark-800">{stats.registered_count}</span>
                  </div>
                  {d.registration_limit && typeof regCount === 'number' && (
                    <div>
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span>Capacity</span>
                        <span>{regCount} / {d.registration_limit} ({limitPct}%)</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200">
                        <div
                          className={`h-2 rounded-full transition-all ${limitPct >= 90 ? 'bg-red-500' : 'bg-diaspark-600'}`}
                          style={{ width: `${limitPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {stats.colleges.length > 0 && (
                    <div>
                      <span className="font-semibold">Participating Colleges:</span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {stats.colleges.map((c) => (
                          <span key={c.id} className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px]">
                            {c.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <span className="font-semibold">Rounds: </span>
                    {(d.rounds_config || []).join(' → ')}
                  </div>
                </div>
              )}

              {/* Action buttons */}
              <div className="mt-4 border-t border-slate-100 pt-4 space-y-2">
                {/* Row 1 */}
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => toggleActive(d)}>
                    {d.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => openEdit(d)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  {/* ── NEW FEATURE 4: Duplicate ── */}
                  <Button variant="secondary" size="sm" onClick={() => duplicateDrive(d)} title="Clone this drive with a new code">
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => emailParticipatingColleges(d)}>
                    <Mail className="h-3.5 w-3.5" />
                    Email TPOs
                  </Button>
                </div>

                {/* Row 2 */}
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" onClick={() => toggleExpand(d)}>
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    {isExpanded ? 'Hide Stats' : 'Stats'}
                  </Button>
                  {/* ── NEW FEATURE 5: View registered students ── */}
                  <Button variant="ghost" size="sm" onClick={() => openRegStudents(d)}>
                    <Users className="h-3.5 w-3.5" />
                    View Students
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setAssignModalDrive(d);
                      setSelectedStudents([]);
                      setAssignSearch('');
                      setAssignCollege('');
                      setAssignBranch('');
                      setAssignYear('');
                      setEligibleOnly(false);
                      setAssignError('');
                    }}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Assign Students
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}

        {filteredDrives.length === 0 && (
          <div className="col-span-2 rounded-xl border border-dashed border-slate-200 py-16 text-center text-sm text-slate-400">
            {searchQuery ? `No drives match "${searchQuery}".` : 'No drives found for this filter.'}
          </div>
        )}
      </div>}

      {/* ── Create / Edit Modal ───────────────────────────────────────────── */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDrive ? `Edit Drive — ${editingDrive.drive_code}` : 'Create Campus Drive'}
      >
        {saveError && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {saveError}
          </div>
        )}
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">Drive Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Drive Code *{!editingDrive && <span className="ml-1 font-normal text-slate-400">(unique)</span>}
            </label>
            <input
              required
              disabled={Boolean(editingDrive)}
              value={form.drive_code}
              onChange={(e) => setForm({ ...form, drive_code: e.target.value.toUpperCase() })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              placeholder="e.g. DRIVE-2027-01"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Drive Date *</label>
            <input
              type="date"
              required
              value={form.drive_date}
              onChange={(e) => setForm({ ...form, drive_date: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Location *</label>
            <input
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Registration Limit</label>
            <input
              type="number"
              min="1"
              value={form.registration_limit}
              onChange={(e) => setForm({ ...form, registration_limit: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Eligible Years (comma separated)</label>
            <input
              value={form.eligible_years}
              onChange={(e) => setForm({ ...form, eligible_years: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          {!editingDrive && (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Participating Colleges</label>
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3 max-h-36 overflow-y-auto">
                {colleges.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.college_ids.includes(c.id)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...form.college_ids, c.id]
                          : form.college_ids.filter((id) => id !== c.id);
                        setForm({ ...form, college_ids: next });
                      }}
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold">Eligible Branches (comma separated)</label>
            <input
              value={form.eligible_branches}
              onChange={(e) => setForm({ ...form, eligible_branches: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold">Recruitment Rounds (comma separated)</label>
            <input
              value={form.rounds_config}
              onChange={(e) => setForm({ ...form, rounds_config: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saving}>{editingDrive ? 'Save Changes' : 'Create Drive'}</Button>
          </div>
        </form>
      </Modal>

      {/* ── Assign Students Modal ─────────────────────────────────────────── */}
      <Modal
        open={Boolean(assignModalDrive)}
        onClose={() => { setAssignModalDrive(null); setAssignSearch(''); }}
        title={`Assign Students — ${assignModalDrive?.title || ''}`}
      >
        {/* Search within students */}
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search students..."
            value={assignSearch}
            onChange={(e) => setAssignSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <select aria-label="Filter candidates by college" value={assignCollege} onChange={(e) => setAssignCollege(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">All colleges</option>
            {colleges.map((college) => <option key={college.id} value={college.id}>{college.name}</option>)}
          </select>
          <select aria-label="Filter candidates by branch" value={assignBranch} onChange={(e) => setAssignBranch(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">All branches</option>
            {[...new Set(students.map((student) => student.branch).filter(Boolean))].sort().map((branch) => (
              <option key={branch} value={branch}>{branch}</option>
            ))}
          </select>
          <select aria-label="Filter candidates by graduation year" value={assignYear} onChange={(e) => setAssignYear(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">All graduation years</option>
            {[...new Set(students.map((student) => String(student.graduation_year || '')).filter(Boolean))].sort().map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs">
            <input type="checkbox" checked={eligibleOnly} onChange={(e) => setEligibleOnly(e.target.checked)} />
            Match drive eligibility
          </label>
        </div>
        <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
          <span>{filteredAssignStudents.length} candidates match filters · {selectedStudents.length} selected</span>
          <div className="flex gap-2">
            <button type="button" className="font-semibold text-diaspark-700" onClick={() => setSelectedStudents((prev) => [...new Set([...prev, ...filteredAssignStudents.map((student) => student.id)])])}>
              Select visible
            </button>
            <button type="button" className="font-semibold text-slate-500" onClick={() => setSelectedStudents((prev) => prev.filter((id) => !filteredAssignStudents.some((student) => student.id === id)))}>
              Clear visible
            </button>
          </div>
        </div>
        {assignError && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-2 text-xs text-red-700">{assignError}</p>}
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {filteredAssignStudents.map((s) => (
            <label
              key={s.id}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-diaspark-50"
            >
              <span>
                <strong>{s.full_name}</strong>{' '}
                <span className="text-diaspark-700">({s.student_code})</span>
                {' '}— {s.college_name}
              </span>
              <input
                type="checkbox"
                checked={selectedStudents.includes(s.id)}
                onChange={(e) =>
                  setSelectedStudents((prev) =>
                    e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id),
                  )
                }
              />
            </label>
          ))}
          {filteredAssignStudents.length === 0 && (
            <p className="py-4 text-center text-xs text-slate-400">No students match your search.</p>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-slate-500">{selectedStudents.length} selected</span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => { setAssignModalDrive(null); setAssignSearch(''); }}>
              Cancel
            </Button>
            <Button loading={assigning} disabled={selectedStudents.length === 0} onClick={handleAssignStudents}>
              Assign ({selectedStudents.length})
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── NEW FEATURE 5: Registered Students Modal ─────────────────────── */}
      <Modal
        open={Boolean(regStudentsDrive)}
        onClose={() => setRegStudentsDrive(null)}
        title={`Registered Students — ${regStudentsDrive?.title || ''}`}
        maxWidth="max-w-3xl"
      >
        {regError ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <span>{regError}</span>
            <Button size="sm" variant="outline" onClick={() => openRegStudents(regStudentsDrive)}>Retry</Button>
          </div>
        ) : regLoading ? (
          <Spinner label="Loading registered students..." />
        ) : regStudents.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            No students registered for this drive yet.
          </div>
        ) : (
          <>
            <p className="mb-3 text-xs text-slate-500">
              Showing {filteredRegStudents.length} of {regStudents.length} registered students
            </p>
            <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="search"
                aria-label="Search registered students"
                placeholder="Search name, code, college..."
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select aria-label="Filter registered students by branch" value={regBranch} onChange={(e) => setRegBranch(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">All branches</option>
                {[...new Set(regStudents.map((student) => student.branch).filter(Boolean))].sort().map((branch) => (
                  <option key={branch} value={branch}>{branch}</option>
                ))}
              </select>
              <select aria-label="Filter registered students by year" value={regYear} onChange={(e) => setRegYear(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">All graduation years</option>
                {[...new Set(regStudents.map((student) => String(student.graduation_year || '')).filter(Boolean))].sort().map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
              <select aria-label="Filter registered students by status" value={regStatus} onChange={(e) => setRegStatus(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">All registration statuses</option>
                {[...new Set(regStudents.map((student) => student.registration_status).filter(Boolean))].sort().map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </div>
            <div className="mb-2 flex justify-end">
              <Button size="sm" variant="secondary" disabled={!filteredRegStudents.length} onClick={exportRegisteredStudents}>
                <Download className="h-3.5 w-3.5" /> Export filtered roster
              </Button>
            </div>
            <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-diaspark-50/90">
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-diaspark-900">
                    <th className="px-3 py-2">Candidate ID</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">College</th>
                    <th className="px-3 py-2">Branch</th>
                    <th className="px-3 py-2">Year</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Registered On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRegStudents.map((s) => (
                    <tr key={s.student_id} className="hover:bg-diaspark-50/30">
                      <td className="px-3 py-2 font-semibold text-diaspark-800">{s.student_code}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">{s.full_name}</div>
                        <div className="text-slate-400">{s.email}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-600">{s.college_name}</td>
                      <td className="px-3 py-2 text-slate-600">{s.branch}</td>
                      <td className="px-3 py-2 text-slate-600">{s.graduation_year}</td>
                      <td className="px-3 py-2">
                        <Badge tone="green">{s.registration_status}</Badge>
                      </td>
                      <td className="px-3 py-2 text-slate-500">
                        {new Date(s.registered_at).toLocaleDateString('en-IN', {
                          day: '2-digit', month: 'short', year: 'numeric',
                        })}
                      </td>
                    </tr>
                  ))}
                  {filteredRegStudents.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-500">No registered students match these filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="mt-4 flex justify-end">
          <Button variant="outline" onClick={() => setRegStudentsDrive(null)}>Close</Button>
        </div>
      </Modal>
    </div>
  );
}

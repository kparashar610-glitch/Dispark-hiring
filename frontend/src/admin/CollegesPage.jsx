import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Building2,
  Check,
  Copy,
  Download,
  Edit2,
  Eye,
  GraduationCap,
  LayoutGrid,
  List,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ToggleLeft,
  ToggleRight,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { collegesApi, studentsApi } from '../services/endpoints';
import { Badge, Button, Card, Modal, PageHeader, Spinner } from '../components/UI';

const emptyForm = {
  name: '',
  code: '',
  city: '',
  state: '',
  address: '',
  tpo_name: '',
  tpo_email: '',
  tpo_phone: '',
};

export default function CollegesPage() {
  const [colleges, setColleges] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [pageError, setPageError] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [cohortFilter, setCohortFilter] = useState('');
  const [enrollmentFilter, setEnrollmentFilter] = useState('all');
  const [contactFilter, setContactFilter] = useState('all');
  const [minimumStudents, setMinimumStudents] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [directoryCollege, setDirectoryCollege] = useState(null);
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryBranch, setDirectoryBranch] = useState('');
  const [directoryStatus, setDirectoryStatus] = useState('');
  const [directorySort, setDirectorySort] = useState('name');

  // New Feature 1 & 2: State/Status filters, sorting, and Table/Grid toggle
  const [stateFilter, setStateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('name_asc');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'

  // New Feature 4: College Detail Slide-Over Drawer
  const [drawerCollege, setDrawerCollege] = useState(null);

  // New Feature 5: Bulk selection + Copy feedback
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [bulkMessage, setBulkMessage] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);

  const load = () => {
    setLoading(true);
    setPageError('');
    Promise.all([collegesApi.list(), studentsApi.list()])
      .then(([cRes, sRes]) => {
        const collegeList = cRes.data || [];
        setColleges(collegeList);
        setStudents(sRes.data || []);
        setDrawerCollege((prev) =>
          prev ? collegeList.find((c) => c.id === prev.id) || null : null,
        );
      })
      .catch((err) => setPageError(err.response?.data?.detail || 'Could not load colleges and student records.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  // Compute rich per-college stats from students
  const collegeStats = useMemo(() => {
    const map = {};
    for (const s of students) {
      const cid = s.college_id;
      if (!map[cid]) {
        map[cid] = { count: 0, active: 0, cgpaSum: 0, cgpaCnt: 0, branches: {}, students: [] };
      }
      map[cid].count += 1;
      if (s.is_active) map[cid].active += 1;
      if (s.cgpa != null && Number.isFinite(Number(s.cgpa)) && Number(s.cgpa) > 0) {
        map[cid].cgpaSum += Number(s.cgpa);
        map[cid].cgpaCnt += 1;
      }
      const br = s.branch || 'Other';
      map[cid].branches[br] = (map[cid].branches[br] || 0) + 1;
      map[cid].students.push(s);
    }
    return map;
  }, [students]);

  const availableStates = useMemo(
    () => [...new Set(colleges.map((c) => c.state).filter(Boolean))].sort(),
    [colleges],
  );
  const availableBranches = useMemo(
    () => [...new Set(students.map((student) => student.branch).filter(Boolean))].sort(),
    [students],
  );
  const availableCohorts = useMemo(
    () => [...new Set(students.map((student) => String(student.graduation_year || '')).filter(Boolean))].sort(),
    [students],
  );

  // KPI metrics
  const kpi = useMemo(() => {
    const total = colleges.length;
    const active = colleges.filter((c) => c.is_active).length;
    const totalStudents = students.length;
    const cities = new Set(colleges.map((c) => (c.city || '').trim().toLowerCase()).filter(Boolean)).size;
    return { total, active, inactive: total - active, totalStudents, cities, states: availableStates.length };
  }, [colleges, students, availableStates]);

  // Readiness & Top Partner summary (replaces chart)
  const partnerInsights = useMemo(() => {
    const activeColleges = colleges.filter((c) => c.is_active);
    const missingContact = activeColleges.filter((c) => !c.tpo_email || !c.tpo_phone);
    const tpoEmails = [...new Set(activeColleges.map((c) => (c.tpo_email || '').trim()).filter(Boolean))];
    const topByStudents = [...colleges]
      .map((c) => ({ college: c, count: collegeStats[c.id]?.count || 0 }))
      .sort((a, b) => b.count - a.count)[0];
    const topByCgpa = [...colleges]
      .filter((c) => collegeStats[c.id]?.cgpaCnt > 0)
      .map((c) => ({
        college: c,
        avgCgpa: collegeStats[c.id].cgpaSum / collegeStats[c.id].cgpaCnt,
      }))
      .sort((a, b) => b.avgCgpa - a.avgCgpa)[0];
    return { missingContact, tpoEmails, topByStudents, topByCgpa };
  }, [colleges, collegeStats]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = colleges.filter((c) => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q) ||
        (c.tpo_name || '').toLowerCase().includes(q);
      const matchesState = !stateFilter || c.state === stateFilter;
      const matchesStatus =
        !statusFilter ||
        (statusFilter === 'ACTIVE' ? c.is_active : !c.is_active);
      const stat = collegeStats[c.id];
      const cohortStudents = (stat?.students || []).filter((student) =>
        (!branchFilter || student.branch === branchFilter) &&
        (!cohortFilter || String(student.graduation_year || '') === cohortFilter),
      );
      const matchesBranch = !branchFilter || cohortStudents.length > 0;
      const matchesCohort = !cohortFilter || cohortStudents.length > 0;
      const matchesEnrollment =
        enrollmentFilter === 'all' ||
        (enrollmentFilter === 'populated' ? (stat?.count || 0) > 0 : (stat?.count || 0) === 0);
      const matchesContact =
        contactFilter === 'all' ||
        (contactFilter === 'complete'
          ? Boolean(c.tpo_email && c.tpo_phone)
          : contactFilter === 'missing-email'
            ? !c.tpo_email
            : !c.tpo_phone);
      const matchesMinimum = !minimumStudents || (stat?.count || 0) >= Number(minimumStudents);
      return matchesSearch && matchesState && matchesStatus && matchesBranch &&
        matchesCohort && matchesEnrollment && matchesContact && matchesMinimum;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'students_desc':
          return (collegeStats[b.id]?.count || 0) - (collegeStats[a.id]?.count || 0);
        case 'code_asc':
          return a.code.localeCompare(b.code);
        case 'city_asc':
          return (a.city || '').localeCompare(b.city || '');
        default:
          return a.name.localeCompare(b.name);
      }
    });
  }, [colleges, search, stateFilter, statusFilter, sortBy, collegeStats, branchFilter, cohortFilter, enrollmentFilter, contactFilter, minimumStudents]);

  const hasFilters = Boolean(search || stateFilter || statusFilter || sortBy !== 'name_asc' ||
    branchFilter || cohortFilter || enrollmentFilter !== 'all' || contactFilter !== 'all' || minimumStudents);
  const allSelected = filtered.length > 0 && filtered.every((c) => selectedIds.includes(c.id));

  const copyValue = (key, text) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (col) => {
    setEditingId(col.id);
    setForm({
      name: col.name || '',
      code: col.code || '',
      city: col.city || '',
      state: col.state || '',
      address: col.address || '',
      tpo_name: col.tpo_name || '',
      tpo_email: col.tpo_email || '',
      tpo_phone: col.tpo_phone || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await collegesApi.update(editingId, form);
      } else {
        await collegesApi.create(form);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not save college.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (col) => {
    try {
      if (col.is_active) {
        await collegesApi.remove(col.id);
      } else {
        await collegesApi.update(col.id, { is_active: true });
      }
      load();
    } catch (err) {
      setPageError(err.response?.data?.detail || 'Cannot update college status.');
    }
  };

  // Feature 5: Bulk Activate / Deactivate
  const handleBulkStatus = async (activate) => {
    if (!selectedIds.length) return;
    setBulkUpdating(true);
    setBulkMessage('');
    let done = 0;
    let failed = 0;
    for (const id of selectedIds) {
      try {
        if (activate) await collegesApi.update(id, { is_active: true });
        else await collegesApi.remove(id);
        done += 1;
      } catch {
        failed += 1;
      }
    }
    setBulkUpdating(false);
    setBulkMessage(`${done} college(s) ${activate ? 'activated' : 'deactivated'}${failed ? `; ${failed} failed` : ''}.`);
    load();
  };

  const exportCSV = () => {
    const rows = [
      ['Code', 'College Name', 'City', 'State', 'TPO Name', 'TPO Email', 'TPO Phone', 'Students', 'Avg CGPA', 'Status'],
      ...filtered.map((c) => {
        const st = collegeStats[c.id];
        const avgCgpa = st?.cgpaCnt ? (st.cgpaSum / st.cgpaCnt).toFixed(2) : '';
        return [
          c.code, c.name, c.city, c.state,
          c.tpo_name || '', c.tpo_email || '', c.tpo_phone || '',
          st?.count || 0,
          avgCgpa,
          c.is_active ? 'Active' : 'Inactive',
        ];
      }),
    ];
    const csv = `\uFEFF${rows
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `colleges-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelect = (id) => {
    setSelectedIds((curr) =>
      curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id],
    );
  };

  const toggleSelectAll = () => {
    setSelectedIds((curr) =>
      allSelected
        ? curr.filter((id) => !filtered.some((c) => c.id === id))
        : [...new Set([...curr, ...filtered.map((c) => c.id)])],
    );
  };

  const selectedColleges = colleges.filter((college) => selectedIds.includes(college.id));
  const selectedTpoEmails = [...new Set(selectedColleges.map((college) => college.tpo_email).filter(Boolean))];
  const directoryStudents = useMemo(() => {
    if (!directoryCollege) return [];
    const query = directorySearch.trim().toLowerCase();
    return (collegeStats[directoryCollege.id]?.students || [])
      .filter((student) =>
        (!query || [student.full_name, student.student_code, student.email, student.branch]
          .some((value) => String(value || '').toLowerCase().includes(query))) &&
        (!directoryBranch || student.branch === directoryBranch) &&
        (!directoryStatus || student.account_status === directoryStatus),
      )
      .sort((a, b) => directorySort === 'cgpa'
        ? (Number(b.cgpa) || 0) - (Number(a.cgpa) || 0)
        : directorySort === 'branch'
          ? String(a.branch || '').localeCompare(String(b.branch || '')) || String(a.full_name || '').localeCompare(String(b.full_name || ''))
          : String(a.full_name || '').localeCompare(String(b.full_name || '')));
  }, [directoryCollege, directorySearch, directoryBranch, directoryStatus, directorySort, collegeStats]);

  const exportStudentRoster = (college, roster) => {
    const rows = [
      ['Student Code', 'Name', 'Email', 'Branch', 'Graduation Year', 'CGPA', 'Account Status'],
      ...roster.map((student) => [
        student.student_code || '', student.full_name || '', student.email || '',
        student.branch || '', student.graduation_year || '', student.cgpa ?? '',
        student.account_status || '',
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((value) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(college.code || 'college').replace(/[^a-z0-9_-]/gi, '-')}-students.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <Spinner label="Loading participating colleges..." />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Colleges Management"
        subtitle="Manage partner colleges, TPO contacts, candidate counts, and campus analytics."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={load}>
              <RotateCcw className="h-4 w-4" />
              Refresh
            </Button>
            <Button variant="secondary" onClick={exportCSV} disabled={filtered.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={openCreate}>
              <Building2 className="h-4 w-4" />
              Add College
            </Button>
          </div>
        }
      />

      {pageError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <span>{pageError}</span>
          <Button size="sm" variant="outline" onClick={load}>Retry loading data</Button>
        </div>
      )}

      {/* New Feature 1: Interactive KPI Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Total Colleges',
            value: kpi.total,
            hint: `${kpi.inactive} inactive`,
            icon: Building2,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
            active: !statusFilter,
            onClick: () => setStatusFilter(''),
          },
          {
            label: 'Active Partners',
            value: kpi.active,
            hint: 'Open for registration',
            icon: ToggleRight,
            tone: 'bg-teal-50 text-teal-700 border-teal-200/70',
            active: statusFilter === 'ACTIVE',
            onClick: () => setStatusFilter('ACTIVE'),
          },
          {
            label: 'Total Candidates',
            value: kpi.totalStudents,
            hint: 'Across partner colleges',
            icon: Users,
            tone: 'bg-violet-50 text-violet-700 border-violet-200/70',
            active: false,
            onClick: null,
          },
          {
            label: 'Geographic Reach',
            value: `${kpi.cities} / ${kpi.states}`,
            hint: 'Cities / States covered',
            icon: MapPin,
            tone: 'bg-amber-50 text-amber-700 border-amber-200/70',
            active: false,
            onClick: null,
          },
        ].map(({ label, value, hint, icon: Icon, tone, active, onClick }) => {
          const Tag = onClick ? 'button' : 'div';
          return (
            <Tag
              key={label}
              type={onClick ? 'button' : undefined}
              onClick={onClick || undefined}
              className={`flex items-center justify-between gap-3 rounded-xl border bg-white p-4 text-left shadow-sm transition ${
                active ? 'border-diaspark-600 ring-2 ring-diaspark-100' : 'border-slate-200/80 hover:border-diaspark-300'
              } ${onClick ? 'cursor-pointer' : ''}`}
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {label}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p>
              </div>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
            </Tag>
          );
        })}
      </div>

      {/* Replacement Feature: TPO Outreach & Partner Highlights Panel */}
      <div className="grid gap-3 lg:grid-cols-3">
        {/* Top Partner Highlight */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 to-white p-4 shadow-sm">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              Top Participating College
            </p>
            <p className="mt-1 truncate text-sm font-bold text-slate-900">
              {partnerInsights.topByStudents?.college?.name || 'No data yet'}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              {partnerInsights.topByStudents?.count || 0} candidate(s)
              {partnerInsights.topByCgpa
                ? ` · Highest avg CGPA: ${partnerInsights.topByCgpa.college.code} (${partnerInsights.topByCgpa.avgCgpa.toFixed(2)})`
                : ''}
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Trophy className="h-5 w-5" />
          </span>
        </div>

        {/* One-Click Copy All Active TPO Emails */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              TPO Bulk Outreach
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {partnerInsights.tpoEmails.length} active TPO email(s) ready
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              Copy all emails to send drive invites at once
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={partnerInsights.tpoEmails.length === 0}
            onClick={() => copyValue('all-tpo', partnerInsights.tpoEmails.join(', '))}
          >
            {copiedKey === 'all-tpo' ? (
              <><Check className="h-3.5 w-3.5" /> Copied</>
            ) : (
              <><Mail className="h-3.5 w-3.5" /> Copy All</>
            )}
          </Button>
        </div>

        {/* Missing TPO Contact Alerts */}
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm ${
            partnerInsights.missingContact.length > 0
              ? 'border-amber-200 bg-amber-50/70'
              : 'border-emerald-200/70 bg-emerald-50/40'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`text-[10px] font-bold uppercase tracking-wider ${
                partnerInsights.missingContact.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              Contact Completeness
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {partnerInsights.missingContact.length > 0
                ? `${partnerInsights.missingContact.length} college(s) missing TPO info`
                : 'All active TPO contacts complete'}
            </p>
            {partnerInsights.missingContact.length > 0 ? (
              <div className="mt-1 flex flex-wrap gap-1">
                {partnerInsights.missingContact.slice(0, 3).map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => openEdit(col)}
                    className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
                  >
                    Fix {col.code}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-0.5 text-xs text-slate-500">Email & phone verified for outreach</p>
            )}
          </div>
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
              partnerInsights.missingContact.length > 0 ? 'bg-amber-500' : 'bg-emerald-600'
            }`}
          >
            {partnerInsights.missingContact.length > 0 ? (
              <AlertCircle className="h-5 w-5" />
            ) : (
              <Check className="h-5 w-5" />
            )}
          </span>
        </div>
      </div>

      {/* New Feature 2: Filters, Sorting & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search name, code, city, or TPO..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All States</option>
            {availableStates.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <select
            aria-label="Filter by student branch"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Student Branches</option>
            {availableBranches.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
          </select>
          <select
            aria-label="Filter by graduation year"
            value={cohortFilter}
            onChange={(e) => setCohortFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Graduation Years</option>
            {availableCohorts.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
          <select
            aria-label="Filter colleges by enrollment"
            value={enrollmentFilter}
            onChange={(e) => setEnrollmentFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Any Enrollment</option>
            <option value="populated">Has Students</option>
            <option value="empty">No Students</option>
          </select>
          <select
            aria-label="Filter TPO contact completeness"
            value={contactFilter}
            onChange={(e) => setContactFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Any TPO Contact</option>
            <option value="complete">Email + phone present</option>
            <option value="missing-email">Missing email</option>
            <option value="missing-phone">Missing phone</option>
          </select>
          <label className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600">
            Min students
            <input
              aria-label="Minimum student enrollment"
              type="number"
              min="0"
              value={minimumStudents}
              onChange={(e) => setMinimumStudents(e.target.value)}
              className="w-16 border-0 p-0 text-sm focus:ring-0"
            />
          </label>
          <select
            aria-label="Sort colleges"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="code_asc">Sort: Code</option>
            <option value="city_asc">Sort: City</option>
            <option value="students_desc">Sort: Most Students</option>
          </select>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setStateFilter('');
                setStatusFilter('');
                setSortBy('name_asc');
                setBranchFilter('');
                setCohortFilter('');
                setEnrollmentFilter('all');
                setContactFilter('all');
                setMinimumStudents('');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>

        <div className="flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
              viewMode === 'table' ? 'bg-diaspark-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <List className="h-3.5 w-3.5" /> Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
              viewMode === 'grid' ? 'bg-diaspark-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Cards
          </button>
        </div>
      </div>

      {bulkMessage && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {bulkMessage}
        </p>
      )}

      {/* New Feature 5: Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-diaspark-200 bg-diaspark-50 p-3">
          <span className="text-sm font-semibold text-diaspark-900">
            {selectedIds.length} college(s) selected
          </span>
          <Button size="sm" variant="secondary" loading={bulkUpdating} onClick={() => handleBulkStatus(true)}>
            Bulk Activate
          </Button>
          <Button size="sm" variant="danger" loading={bulkUpdating} onClick={() => handleBulkStatus(false)}>
            Bulk Deactivate
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setCompareOpen((open) => !open)}>
            <ArrowUpDown className="h-3.5 w-3.5" />
            {compareOpen ? 'Hide comparison' : `Compare (${selectedColleges.length})`}
          </Button>
          <a
            href={selectedTpoEmails.length
              ? `mailto:?bcc=${encodeURIComponent(selectedTpoEmails.join(','))}&subject=${encodeURIComponent('Campus recruitment opportunity')}`
              : undefined}
            aria-disabled={selectedTpoEmails.length === 0}
            className={`inline-flex items-center rounded-lg border px-3 py-2 text-xs font-semibold ${
              selectedTpoEmails.length
                ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                : 'pointer-events-none border-slate-200 bg-slate-100 text-slate-400'
            }`}
          >
            <Mail className="mr-1.5 h-3.5 w-3.5" />
            Email selected TPOs ({selectedTpoEmails.length})
          </a>
          <Button size="sm" variant="outline" disabled={bulkUpdating} onClick={() => setSelectedIds([])}>
            Clear
          </Button>
        </div>
      )}

      {compareOpen && selectedColleges.length > 0 && (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Selected college comparison</h2>
            <Button size="sm" variant="ghost" onClick={() => setCompareOpen(false)}>Close</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead><tr className="border-b border-slate-200 text-slate-500">
                <th className="p-2">Metric</th>
                {selectedColleges.map((college) => <th key={college.id} className="p-2">{college.name}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ['Students', (college) => collegeStats[college.id]?.count || 0],
                  ['Active students', (college) => collegeStats[college.id]?.active || 0],
                  ['Average CGPA', (college) => collegeStats[college.id]?.cgpaCnt
                    ? (collegeStats[college.id].cgpaSum / collegeStats[college.id].cgpaCnt).toFixed(2) : '—'],
                  ['Branches represented', (college) => Object.keys(collegeStats[college.id]?.branches || {}).length],
                  ['TPO contact', (college) => college.tpo_email && college.tpo_phone ? 'Complete' : 'Incomplete'],
                  ['Status', (college) => college.is_active ? 'Active' : 'Inactive'],
                ].map(([label, valueFor]) => (
                  <tr key={label}>
                    <th className="p-2 font-semibold text-slate-600">{label}</th>
                    {selectedColleges.map((college) => (
                      <td key={college.id} className="p-2 text-slate-800">{valueFor(college)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Table View vs Card Grid View */}
      {viewMode === 'table' ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-diaspark-50/70 text-xs font-semibold uppercase text-diaspark-900">
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all visible colleges"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      disabled={filtered.length === 0}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                  </th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">College Name</th>
                  <th className="px-4 py-3">City / State</th>
                  <th className="px-4 py-3">TPO Contact</th>
                  <th className="px-4 py-3">Students / Avg CGPA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const st = collegeStats[c.id];
                  const avgCgpa = st?.cgpaCnt ? (st.cgpaSum / st.cgpaCnt).toFixed(2) : '—';
                  return (
                    <React.Fragment key={c.id}>
                      <tr
                        className="cursor-pointer hover:bg-diaspark-50/30"
                        onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                      >
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${c.name}`}
                            checked={selectedIds.includes(c.id)}
                            onChange={() => toggleSelect(c.id)}
                            className="h-4 w-4 rounded border-slate-300"
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-diaspark-800">
                          {c.code}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {c.city}, {c.state}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600" onClick={(e) => e.stopPropagation()}>
                          <div className="font-medium text-slate-800">{c.tpo_name || '—'}</div>
                          {c.tpo_email && (
                            <div className="mt-0.5 flex items-center gap-1.5 text-slate-500">
                              <a href={`mailto:${c.tpo_email}`} className="hover:text-diaspark-700 hover:underline">
                                {c.tpo_email}
                              </a>
                              <button
                                type="button"
                                onClick={() => copyValue(`email-${c.id}`, c.tpo_email)}
                                title="Copy TPO email"
                                className="rounded p-0.5 hover:bg-slate-100"
                              >
                                {copiedKey === `email-${c.id}` ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3 text-slate-400" />
                                )}
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center rounded-full bg-diaspark-100 px-2.5 py-0.5 text-xs font-semibold text-diaspark-800">
                              {st?.count || 0}
                            </span>
                            <span className="text-[11px] text-slate-500">CGPA {avgCgpa}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={c.is_active ? 'green' : 'slate'}>
                            {c.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="space-x-1.5 whitespace-nowrap px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setDrawerCollege(c)}
                            title="View college details & students"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-diaspark-700 hover:bg-diaspark-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-diaspark-50"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(c)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium ${
                              c.is_active
                                ? 'border-red-200 text-red-600 hover:bg-red-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {c.is_active ? (
                              <ToggleRight className="h-3.5 w-3.5" />
                            ) : (
                              <ToggleLeft className="h-3.5 w-3.5" />
                            )}
                            {c.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>

                      {expandedId === c.id && (
                        <tr className="bg-diaspark-50/40">
                          <td colSpan={8} className="px-6 py-3 text-xs text-slate-700">
                            <div className="grid gap-2 sm:grid-cols-3">
                              <div>
                                <span className="font-semibold text-slate-500">Address: </span>
                                {c.address || '—'}
                              </div>
                              <div>
                                <span className="font-semibold text-slate-500">TPO Phone: </span>
                                {c.tpo_phone || '—'}
                              </div>
                              <div>
                                <span className="font-semibold text-slate-500">Active Candidates: </span>
                                {st?.active || 0} / {st?.count || 0}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-500">
                      <Building2 className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      {hasFilters ? 'No colleges match your filters.' : 'No colleges registered yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* Card Grid View */
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const st = collegeStats[c.id];
            const avgCgpa = st?.cgpaCnt ? (st.cgpaSum / st.cgpaCnt).toFixed(2) : '—';
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-diaspark-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-lg bg-diaspark-50 px-2.5 py-1 font-mono text-xs font-bold text-diaspark-800">
                      {c.code}
                    </span>
                    <Badge tone={c.is_active ? 'green' : 'slate'}>
                      {c.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900">{c.name}</h3>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-diaspark-600" />
                    {c.city}, {c.state}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Candidates</p>
                      <p className="mt-0.5 text-lg font-bold text-slate-900">{st?.count || 0}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Avg CGPA</p>
                      <p className="mt-0.5 text-lg font-bold text-diaspark-800">{avgCgpa}</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">{c.tpo_name || 'No TPO listed'}</p>
                    {c.tpo_email && (
                      <p className="truncate text-slate-500">{c.tpo_email}</p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <Button size="sm" variant="secondary" className="flex-1" onClick={() => setDrawerCollege(c)}>
                    <Eye className="h-3.5 w-3.5" /> View
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleToggleActive(c)}>
                    {c.is_active ? <ToggleRight className="h-3.5 w-3.5 text-red-600" /> : <ToggleLeft className="h-3.5 w-3.5 text-emerald-700" />}
                  </Button>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No colleges match your filters.
            </div>
          )}
        </div>
      )}

      {/* New Feature 4: College Detail Slide-Over Drawer */}
      {drawerCollege && (() => {
        const st = collegeStats[drawerCollege.id] || { count: 0, active: 0, cgpaSum: 0, cgpaCnt: 0, branches: {}, students: [] };
        const avgCgpa = st.cgpaCnt ? (st.cgpaSum / st.cgpaCnt).toFixed(2) : '—';
        const branchEntries = Object.entries(st.branches).sort((a, b) => b[1] - a[1]);

        return (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]">
            <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-br from-diaspark-900 to-diaspark-800 p-5 text-white">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-emerald-200">{drawerCollege.code}</p>
                  <h2 className="mt-1 text-lg font-bold leading-snug">{drawerCollege.name}</h2>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-emerald-100/80">
                    <MapPin className="h-3.5 w-3.5" />
                    {drawerCollege.city}, {drawerCollege.state}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerCollege(null)}
                  className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Students</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">{st.count}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Active</p>
                    <p className="mt-1 text-xl font-bold text-emerald-700">{st.active}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Avg CGPA</p>
                    <p className="mt-1 text-xl font-bold text-diaspark-800">{avgCgpa}</p>
                  </div>
                </div>

                {/* TPO Contact Card with quick copy + mailto */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">TPO Contact</p>
                  <p className="text-sm font-bold text-slate-900">{drawerCollege.tpo_name || 'Not specified'}</p>
                  {drawerCollege.tpo_email && (
                    <div className="flex items-center justify-between gap-2">
                      <a href={`mailto:${drawerCollege.tpo_email}`} className="inline-flex min-w-0 items-center gap-2 text-diaspark-800 hover:underline">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{drawerCollege.tpo_email}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => copyValue('drawer-email', drawerCollege.tpo_email)}
                        className="inline-flex shrink-0 items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-diaspark-700 ring-1 ring-slate-200"
                      >
                        {copiedKey === 'drawer-email' ? <><Check className="h-3 w-3" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
                      </button>
                    </div>
                  )}
                  {drawerCollege.tpo_phone && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <Phone className="h-3.5 w-3.5 text-diaspark-700" />
                        {drawerCollege.tpo_phone}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyValue('drawer-phone', drawerCollege.tpo_phone)}
                        className="inline-flex shrink-0 items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-diaspark-700 ring-1 ring-slate-200"
                      >
                        {copiedKey === 'drawer-phone' ? <><Check className="h-3 w-3" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
                      </button>
                    </div>
                  )}
                  {drawerCollege.address && (
                    <p className="pt-1 text-slate-500">Address: {drawerCollege.address}</p>
                  )}
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [drawerCollege.address, drawerCollege.city, drawerCollege.state].filter(Boolean).join(', '),
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 pt-1 font-semibold text-diaspark-700 hover:underline"
                  >
                    <MapPin className="h-3.5 w-3.5" /> Open college location in Maps
                  </a>
                </div>

                {/* Branch Breakdown */}
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Branch Breakdown
                  </h3>
                  {branchEntries.length ? (
                    <div className="space-y-2">
                      {branchEntries.map(([br, cnt]) => (
                        <div key={br}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="font-semibold text-slate-700">{br}</span>
                            <span className="font-bold text-slate-900">{cnt}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-diaspark-600"
                              style={{ width: `${Math.round((cnt / st.count) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No students enrolled from this college yet.</p>
                  )}
                </div>

                {/* Enrolled Students List */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Registered Students ({st.students.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      {st.students.length > 0 && (
                        <button
                          type="button"
                          onClick={() => exportStudentRoster(drawerCollege, st.students)}
                          className="text-xs font-semibold text-diaspark-700 hover:underline"
                        >
                          Export roster
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDirectoryCollege(drawerCollege);
                          setDirectorySearch('');
                          setDirectoryBranch('');
                          setDirectoryStatus('');
                          setDirectorySort('name');
                        }}
                        className="text-xs font-semibold text-diaspark-700 hover:underline"
                      >
                        Full directory
                      </button>
                      <Link to="/admin/students" className="text-xs font-semibold text-diaspark-700 hover:underline">
                        Manage all →
                      </Link>
                    </div>
                  </div>
                  {st.students.length ? (
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {st.students.slice(0, 6).map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-800">{s.full_name}</p>
                            <p className="truncate text-slate-500">{s.branch} · CGPA {s.cgpa ?? '—'}</p>
                          </div>
                          <Badge tone={s.account_status === 'ACTIVE' ? 'green' : 'amber'}>
                            {s.account_status === 'PENDING_APPROVAL' ? 'PENDING' : s.account_status}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                      <GraduationCap className="mx-auto mb-1 h-5 w-5 text-slate-300" />
                      No candidates registered yet.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 border-t border-slate-100 bg-slate-50 p-4">
                <Button className="flex-1" size="sm" onClick={() => { setDrawerCollege(null); openEdit(drawerCollege); }}>
                  <Edit2 className="h-3.5 w-3.5" /> Edit College
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleToggleActive(drawerCollege)}>
                  {drawerCollege.is_active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      <Modal
        open={Boolean(directoryCollege)}
        onClose={() => setDirectoryCollege(null)}
        title={`${directoryCollege?.name || 'College'} — Student directory`}
        maxWidth="max-w-4xl"
      >
        {directoryCollege && (
          <>
            <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="search"
                aria-label="Search college students"
                placeholder="Search name, code, email..."
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                aria-label="Filter directory by branch"
                value={directoryBranch}
                onChange={(e) => setDirectoryBranch(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">All branches</option>
                {[...new Set((collegeStats[directoryCollege.id]?.students || [])
                  .map((student) => student.branch).filter(Boolean))].sort().map((branch) => (
                  <option key={branch} value={branch}>{branch}</option>
                ))}
              </select>
              <select
                aria-label="Filter directory by account status"
                value={directoryStatus}
                onChange={(e) => setDirectoryStatus(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">All account statuses</option>
                {[...new Set((collegeStats[directoryCollege.id]?.students || [])
                  .map((student) => student.account_status).filter(Boolean))].sort().map((status) => (
                  <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>
                ))}
              </select>
              <select
                aria-label="Sort college student directory"
                value={directorySort}
                onChange={(e) => setDirectorySort(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="name">Sort by name</option>
                <option value="branch">Sort by branch</option>
                <option value="cgpa">Sort by CGPA (high to low)</option>
              </select>
            </div>
            <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
              <span>{directoryStudents.length} of {collegeStats[directoryCollege.id]?.count || 0} students</span>
              <Button
                size="sm"
                variant="secondary"
                disabled={directoryStudents.length === 0}
                onClick={() => exportStudentRoster(directoryCollege, directoryStudents)}
              >
                <Download className="h-3.5 w-3.5" /> Export filtered roster
              </Button>
            </div>
            <div className="max-h-[55vh] overflow-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="sticky top-0 bg-diaspark-50">
                  <tr className="text-[11px] font-semibold uppercase text-diaspark-900">
                    <th className="px-3 py-2">Student</th><th className="px-3 py-2">Branch / Year</th>
                    <th className="px-3 py-2">CGPA</th><th className="px-3 py-2">Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {directoryStudents.map((student) => (
                    <tr key={student.id}>
                      <td className="px-3 py-2">
                        <p className="font-semibold text-slate-800">{student.full_name}</p>
                        <p className="text-slate-500">{student.student_code} · {student.email}</p>
                      </td>
                      <td className="px-3 py-2 text-slate-600">{student.branch || '—'} / {student.graduation_year || '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{student.cgpa ?? '—'}</td>
                      <td className="px-3 py-2"><Badge tone={student.account_status === 'ACTIVE' ? 'green' : 'amber'}>
                        {student.account_status || 'Unknown'}
                      </Badge></td>
                    </tr>
                  ))}
                  {directoryStudents.length === 0 && (
                    <tr><td colSpan={4} className="p-8 text-center text-slate-500">No students match these directory filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>

      {/* Add / Edit College Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit College' : 'Add Partner College'}
      >
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">College Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">College Code *</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">City *</label>
            <input
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">State *</label>
            <input
              required
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">TPO Name</label>
            <input
              value={form.tpo_name}
              onChange={(e) => setForm({ ...form, tpo_name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">TPO Email</label>
            <input
              type="email"
              value={form.tpo_email}
              onChange={(e) => setForm({ ...form, tpo_email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">TPO Phone</label>
            <input
              value={form.tpo_phone}
              onChange={(e) => setForm({ ...form, tpo_phone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save College
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

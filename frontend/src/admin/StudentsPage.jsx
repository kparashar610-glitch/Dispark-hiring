import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  Mail,
  Phone,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { collegesApi, examsApi, studentsApi } from '../services/endpoints';
import { Badge, Button, Card, Modal, PageHeader, Spinner } from '../components/UI';

const profileChangeFields = [
  ['full_name', 'Full Name'],
  ['mobile_number', 'Phone'],
  ['college_id', 'College'],
  ['registration_number', 'Registration Number'],
  ['branch', 'Branch'],
  ['academic_year', 'Academic Year'],
  ['graduation_year', 'Graduation Year'],
  ['cgpa', 'CGPA'],
  ['semester', 'Semester'],
  ['marks_10th', '10th Marks'],
  ['marks_12th', '12th Marks'],
];

const emptyCreateForm = {
  full_name: '',
  email: '',
  mobile_number: '',
  password: '',
  college_id: '',
  registration_number: '',
  branch: 'Computer Science',
  academic_year: 'Final Year',
  graduation_year: String(new Date().getFullYear()),
  cgpa: '',
  semester: '',
  marks_10th: '',
  marks_12th: '',
  assigned_exam_id: '',
  account_status: 'ACTIVE',
};

const candidateProfileFields = [
  ['full_name', 'Name'],
  ['email', 'Email'],
  ['mobile_number', 'Phone'],
  ['college_name', 'College'],
  ['registration_number', 'Registration number'],
  ['branch', 'Branch'],
  ['graduation_year', 'Graduation year'],
];

const missingCandidateFields = (student) =>
  candidateProfileFields
    .filter(([key]) => student[key] === null || student[key] === undefined || String(student[key]).trim() === '')
    .map(([, label]) => label);

const readCandidateViews = () => {
  try {
    const stored = window.localStorage.getItem('diaspark.students.savedViews');
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [profileChangeRequests, setProfileChangeRequests] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [publishedExams, setPublishedExams] = useState([]);
  const [search, setSearch] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [examFilter, setExamFilter] = useState('');
  const [cgpaMin, setCgpaMin] = useState('');
  const [cgpaMax, setCgpaMax] = useState('');
  const [profileCompletenessFilter, setProfileCompletenessFilter] = useState('');
  const [sortConfig, setSortConfig] = useState(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [bulkExamId, setBulkExamId] = useState('');
  const [bulkAssigning, setBulkAssigning] = useState(false);
  const [bulkAssignMessage, setBulkAssignMessage] = useState('');
  const [bulkAssignError, setBulkAssignError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [profileChangeError, setProfileChangeError] = useState('');

  // Assign exam modal state
  const [assignModal, setAssignModal] = useState(null);
  const [assigningExams, setAssigningExams] = useState([]);
  const [assigning, setAssigning] = useState(false);
  const [assignMsg, setAssignMsg] = useState('');

  // Feature 1: Candidate detail slide-over drawer
  const [drawerStudent, setDrawerStudent] = useState(null);

  // Feature 2: Bulk status update (activate / deactivate)
  const [bulkDeactivating, setBulkDeactivating] = useState(false);
  const [bulkDeactivateMsg, setBulkDeactivateMsg] = useState('');

  // Feature 3: Add candidate manually modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Feature 4: Import Excel modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [importError, setImportError] = useState('');

  // Feature 5: Copy email toast & pagination
  const [copiedEmailId, setCopiedEmailId] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [savedCandidateViews, setSavedCandidateViews] = useState(readCandidateViews);
  const [candidateViewName, setCandidateViewName] = useState('');
  const [selectedCandidateView, setSelectedCandidateView] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [selectionActionMessage, setSelectionActionMessage] = useState('');

  const filteredCandidates = useMemo(
    () =>
      students.filter((student) => {
        const assignedExamIds = student.assigned_exam_ids || [];
        return (
          (!statusFilter || student.account_status === statusFilter) &&
          (!branchFilter || student.branch === branchFilter) &&
          (!yearFilter || String(student.graduation_year) === yearFilter) &&
          (!examFilter ||
            (examFilter === 'unassigned'
              ? assignedExamIds.length === 0
              : assignedExamIds.includes(Number(examFilter)))) &&
          (!cgpaMin || (Number.isFinite(Number(student.cgpa)) && Number(student.cgpa) >= Number(cgpaMin))) &&
          (!cgpaMax || (Number.isFinite(Number(student.cgpa)) && Number(student.cgpa) <= Number(cgpaMax))) &&
          (!profileCompletenessFilter ||
            (profileCompletenessFilter === 'incomplete'
              ? missingCandidateFields(student).length > 0
              : missingCandidateFields(student).length === 0))
        );
      }),
    [students, statusFilter, branchFilter, yearFilter, examFilter, cgpaMin, cgpaMax, profileCompletenessFilter],
  );

  const sortedCandidates = useMemo(() => {
    if (!sortConfig) return filteredCandidates;
    const { key, direction } = sortConfig;
    return [...filteredCandidates].sort((a, b) => {
      const left = key === 'branch_year' ? `${a.branch || ''} ${a.graduation_year || ''}` : a[key];
      const right = key === 'branch_year' ? `${b.branch || ''} ${b.graduation_year || ''}` : b[key];
      const comparison = key === 'created_at' || key === 'cgpa'
        ? (Number(key === 'cgpa' ? left : new Date(left).getTime()) || 0) -
          (Number(key === 'cgpa' ? right : new Date(right).getTime()) || 0)
        : String(left ?? '').localeCompare(String(right ?? ''), undefined, {
            numeric: true,
            sensitivity: 'base',
          });
      return direction === 'asc' ? comparison : -comparison;
    });
  }, [filteredCandidates, sortConfig]);

  // Pagination slice
  const totalPages = Math.max(1, Math.ceil(sortedCandidates.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedCandidates = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedCandidates.slice(start, start + pageSize);
  }, [sortedCandidates, currentPage, pageSize]);

  // Live KPI metrics
  const kpiStats = useMemo(() => {
    const total = students.length;
    const active = students.filter((s) => s.account_status === 'ACTIVE').length;
    const pending = students.filter((s) => s.account_status === 'PENDING_APPROVAL').length;
    const unassigned = students.filter((s) => (s.assigned_exam_ids || []).length === 0).length;
    const cgpas = students.map((s) => Number(s.cgpa)).filter((v) => Number.isFinite(v) && v > 0);
    const avgCgpa = cgpas.length ? (cgpas.reduce((a, b) => a + b, 0) / cgpas.length).toFixed(2) : '—';
    return { total, active, pending, unassigned, avgCgpa };
  }, [students]);

  const selectableCandidateIds = sortedCandidates.map((student) => student.id);
  const selectedStudents = useMemo(
    () => students.filter((s) => selectedStudentIds.includes(s.id)),
    [students, selectedStudentIds],
  );
  const selectedActiveIds = useMemo(
    () => selectedStudents.filter((s) => s.is_active).map((s) => s.id),
    [selectedStudents],
  );
  const allCandidatesSelected =
    selectableCandidateIds.length > 0 &&
    selectableCandidateIds.every((id) => selectedStudentIds.includes(id));

  const hasFilters = Boolean(
    search || collegeFilter || statusFilter || branchFilter || yearFilter || examFilter ||
    cgpaMin || cgpaMax || profileCompletenessFilter,
  );
  const invalidCgpaRange = Boolean(cgpaMin && cgpaMax && Number(cgpaMin) > Number(cgpaMax));

  const cohortBreakdown = useMemo(() => {
    const counts = new Map();
    students.forEach((student) => {
      if (student.graduation_year) {
        const year = String(student.graduation_year);
        counts.set(year, (counts.get(year) || 0) + 1);
      }
    });
    return [...counts.entries()].sort(([a], [b]) => Number(a) - Number(b));
  }, [students]);

  const load = (overrides = {}) => {
    setLoading(true);
    setLoadError('');
    setSelectedStudentIds([]);
    Promise.all([
      studentsApi.list({
        search: (overrides.search ?? search) || undefined,
        college_id: (overrides.collegeFilter ?? collegeFilter) || undefined,
      }),
      collegesApi.list(),
      examsApi.list(),
    ])
      .then(([sRes, cRes, eRes]) => {
        const list = sRes.data || [];
        setStudents(list);
        setColleges(cRes.data || []);
        setPublishedExams((eRes.data || []).filter((e) => e.is_published));
        setDrawerStudent((prev) => (prev ? list.find((s) => s.id === prev.id) || null : null));
      })
      .catch((err) => {
        setLoadError(err.response?.data?.detail || 'Unable to load candidate accounts.');
      })
      .finally(() => setLoading(false));

    setProfileChangeError('');
    studentsApi
      .profileChangeRequests()
      .then((response) => setProfileChangeRequests(response.data || []))
      .catch((err) => {
        setProfileChangeError(
          err.response?.data?.detail || 'Unable to load profile update requests.',
        );
      });
  };

  const resetAllFilters = () => {
    setSearch('');
    setCollegeFilter('');
    setStatusFilter('');
    setBranchFilter('');
    setYearFilter('');
    setExamFilter('');
    setCgpaMin('');
    setCgpaMax('');
    setProfileCompletenessFilter('');
    setSortConfig(null);
    setPage(1);
  };

  const saveCandidateView = () => {
    const name = candidateViewName.trim();
    if (!name) return;
    const view = {
      name,
      search,
      collegeFilter,
      statusFilter,
      branchFilter,
      yearFilter,
      examFilter,
      cgpaMin,
      cgpaMax,
      profileCompletenessFilter,
      sortConfig,
    };
    const next = [
      ...savedCandidateViews.filter((item) => item.name.toLowerCase() !== name.toLowerCase()),
      view,
    ];
    setSavedCandidateViews(next);
    window.localStorage.setItem('diaspark.students.savedViews', JSON.stringify(next));
    setSelectedCandidateView(name);
    setCandidateViewName('');
  };

  const applyCandidateView = (name) => {
    const view = savedCandidateViews.find((item) => item.name === name);
    if (!view) return;
    setSearch(view.search || '');
    setCollegeFilter(view.collegeFilter || '');
    setStatusFilter(view.statusFilter || '');
    setBranchFilter(view.branchFilter || '');
    setYearFilter(view.yearFilter || '');
    setExamFilter(view.examFilter || '');
    setCgpaMin(view.cgpaMin || '');
    setCgpaMax(view.cgpaMax || '');
    setProfileCompletenessFilter(view.profileCompletenessFilter || '');
    setSortConfig(view.sortConfig || null);
    setPage(1);
    if ((view.collegeFilter || '') === collegeFilter) load(view);
  };

  const copyEmail = (student) => {
    navigator.clipboard?.writeText(student.email);
    setCopiedEmailId(student.id);
    setTimeout(() => setCopiedEmailId((curr) => (curr === student.id ? null : curr)), 1800);
  };

  // Approve student AND open assign-exam modal right after
  const approveThenAssign = async (student) => {
    try {
      await studentsApi.update(student.id, { account_status: 'ACTIVE' });
      load();
      setAssignModal({ student });
      setAssigningExams(publishedExams.map((e) => e.id));
      setAssignMsg('');
    } catch (err) {
      alert(err.response?.data?.detail || 'Unable to approve candidate.');
    }
  };

  const setCandidateActive = async (student, active) => {
    try {
      await studentsApi.update(student.id, { account_status: active ? 'ACTIVE' : 'INACTIVE' });
      load();
    } catch (err) {
      alert(err.response?.data?.detail || 'Unable to update candidate status.');
    }
  };

  const submitAssign = async () => {
    if (!assignModal || assigningExams.length === 0) return;
    setAssigning(true);
    setAssignMsg('');
    let assigned = 0;
    for (const examId of assigningExams) {
      try {
        const res = await examsApi.assignStudents(examId, [assignModal.student.id]);
        assigned += res.data?.assigned_count || 0;
      } catch {
        // skip duplicates silently
      }
    }
    setAssigning(false);
    setAssignMsg(`Done — assigned to ${assigned} exam(s). Student can now log in and start the exam.`);
    load();
  };

  const submitBulkAssign = async () => {
    if (!bulkExamId || selectedActiveIds.length === 0) return;
    setBulkAssigning(true);
    setBulkAssignMessage('');
    setBulkAssignError('');
    try {
      const response = await examsApi.assignStudents(Number(bulkExamId), selectedActiveIds);
      const assignedCount = response.data?.assigned_count || 0;
      const skippedCount = selectedActiveIds.length - assignedCount;
      setBulkAssignMessage(
        `Assigned to ${assignedCount} active candidate(s). ${skippedCount} already had this exam.`,
      );
      setSelectedStudentIds([]);
      load();
    } catch (error) {
      setBulkAssignError(
        error.response?.data?.detail || 'Unable to assign the exam to selected candidates.',
      );
    } finally {
      setBulkAssigning(false);
    }
  };

  // Feature 2: Bulk Activate / Deactivate
  const submitBulkStatus = async (targetStatus) => {
    if (selectedStudentIds.length === 0) return;
    setBulkDeactivating(true);
    setBulkDeactivateMsg('');
    setBulkAssignError('');
    let updated = 0;
    for (const id of selectedStudentIds) {
      try {
        await studentsApi.update(id, { account_status: targetStatus });
        updated += 1;
      } catch {
        // continue with remaining records
      }
    }
    setBulkDeactivating(false);
    setBulkDeactivateMsg(
      `${updated} candidate(s) marked as ${targetStatus === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE'}.`,
    );
    setSelectedStudentIds([]);
    load();
  };

  // Feature 3: Manual Add Candidate
  const handleCreateStudent = async (event) => {
    event.preventDefault();
    setCreating(true);
    setCreateError('');
    try {
      const payload = {
        full_name: createForm.full_name.trim(),
        email: createForm.email.trim(),
        mobile_number: createForm.mobile_number.trim(),
        password: createForm.password,
        college_id: Number(createForm.college_id),
        registration_number: createForm.registration_number.trim() || undefined,
        branch: createForm.branch.trim(),
        academic_year: createForm.academic_year.trim(),
        graduation_year: Number(createForm.graduation_year),
        cgpa: createForm.cgpa ? Number(createForm.cgpa) : undefined,
        semester: createForm.semester.trim() || undefined,
        marks_10th: createForm.marks_10th ? Number(createForm.marks_10th) : undefined,
        marks_12th: createForm.marks_12th ? Number(createForm.marks_12th) : undefined,
        assigned_exam_id: createForm.assigned_exam_id ? Number(createForm.assigned_exam_id) : undefined,
        account_status: createForm.account_status,
      };
      await studentsApi.create(payload);
      setCreateModalOpen(false);
      setCreateForm(emptyCreateForm);
      setBulkAssignMessage(`Candidate "${payload.full_name}" added successfully.`);
      load();
    } catch (err) {
      setCreateError(err.response?.data?.detail || 'Unable to create candidate account.');
    } finally {
      setCreating(false);
    }
  };

  // Feature 4: Excel Import
  const handleImportSubmit = async (event) => {
    event.preventDefault();
    if (!importFile) return;
    setImporting(true);
    setImportError('');
    setImportResult(null);
    try {
      const res = await studentsApi.importExcel(importFile);
      setImportResult(res.data);
      setImportFile(null);
      load();
    } catch (err) {
      setImportError(err.response?.data?.detail || 'Failed to import Excel file.');
    } finally {
      setImporting(false);
    }
  };

  const downloadImportTemplate = () => {
    const sampleCollegeCode = colleges[0]?.code || 'SGSITS';
    const rows = [
      ['full_name', 'email', 'mobile_number', 'college_code', 'registration_number', 'branch', 'academic_year', 'graduation_year', 'password'],
      ['Sample Candidate', 'sample.student@college.edu', '9876543210', sampleCollegeCode, 'REG-2026-101', 'Computer Science', 'Final Year', '2026', 'TempPass@123'],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = window.URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'candidate-import-template.csv';
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const exportCandidates = (records = sortedCandidates, filenamePrefix = 'candidates') => {
    const rows = [
      ['Candidate ID', 'Name', 'Email', 'College', 'Branch', 'Graduation Year', 'CGPA', 'Registration Number', 'Status', 'Assigned Exams'],
      ...records.map((student) => [
        student.student_code,
        student.full_name,
        student.email,
        student.college_name,
        student.branch,
        student.graduation_year,
        student.cgpa ?? '',
        student.registration_number,
        student.account_status,
        (student.assigned_exam_ids || [])
          .map((id) => publishedExams.find((exam) => exam.id === id)?.title || `Exam ${id}`)
          .join('; '),
      ]),
    ];
    const csv = `\uFEFF${rows
      .map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n')}`;
    const url = window.URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const toggleSort = (key) => {
    setSortConfig((current) =>
      current?.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    );
  };

  const toggleCandidateSelection = (studentId) => {
    setSelectedStudentIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );
  };

  const toggleVisibleSelection = () => {
    setSelectedStudentIds((current) =>
      allCandidatesSelected
        ? current.filter((id) => !selectableCandidateIds.includes(id))
        : [...new Set([...current, ...selectableCandidateIds])],
    );
  };

  const pageCandidateIds = paginatedCandidates.map((student) => student.id);
  const pageSelected = pageCandidateIds.length > 0 && pageCandidateIds.every((id) => selectedStudentIds.includes(id));
  const togglePageSelection = () => {
    setSelectedStudentIds((current) =>
      pageSelected
        ? current.filter((id) => !pageCandidateIds.includes(id))
        : [...new Set([...current, ...pageCandidateIds])],
    );
  };

  const copySelectedEmails = async () => {
    const emails = selectedStudents.map((student) => student.email).filter(Boolean);
    if (!emails.length) {
      setSelectionActionMessage('The selected candidates do not have email addresses.');
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable in this browser.');
      await navigator.clipboard.writeText(emails.join('; '));
      setSelectionActionMessage(`Copied ${emails.length} email address(es).`);
    } catch (error) {
      setSelectionActionMessage(error.message || 'Unable to copy the selected email addresses.');
    }
  };

  const openSelectedEmailDraft = () => {
    const emails = selectedStudents.map((student) => student.email).filter(Boolean);
    if (!emails.length) {
      setSelectionActionMessage('The selected candidates do not have email addresses.');
      return;
    }
    if (emails.length > 50) {
      setSelectionActionMessage('Select 50 or fewer candidates to open a BCC email draft.');
      return;
    }
    window.location.href = `mailto:?bcc=${encodeURIComponent(emails.join(','))}`;
    setSelectionActionMessage(`Opened a BCC draft for ${emails.length} candidate(s).`);
  };

  const reviewProfileChange = async (requestId, decision) => {
    try {
      await studentsApi.reviewProfileChangeRequest(requestId, {
        decision,
        review_note:
          decision === 'APPROVE'
            ? 'Approved after administrator review'
            : 'Rejected after administrator review',
      });
      load();
    } catch (err) {
      alert(err.response?.data?.detail || 'Unable to review this profile change request.');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collegeFilter]);

  useEffect(() => {
    setSelectedStudentIds([]);
    setBulkAssignMessage('');
    setBulkAssignError('');
    setBulkDeactivateMsg('');
    setPage(1);
  }, [statusFilter, branchFilter, yearFilter, examFilter, cgpaMin, cgpaMax, profileCompletenessFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Management — Candidates"
        subtitle="Approve Google registrations, add or import candidates, inspect profiles, and assign exams."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setImportError('');
                setImportResult(null);
                setImportFile(null);
                setImportModalOpen(true);
              }}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Import Excel
            </Button>
            <Button
              variant="secondary"
              disabled={filteredCandidates.length === 0}
              onClick={exportCandidates}
            >
              <Download className="h-4 w-4" />
              Export CSV ({filteredCandidates.length})
            </Button>
            <Button
              onClick={() => {
                setCreateError('');
                setCreateForm({
                  ...emptyCreateForm,
                  college_id: colleges[0]?.id ? String(colleges[0].id) : '',
                });
                setCreateModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Candidate
            </Button>
          </>
        }
      />

      {/* Feature 1: Interactive Candidate KPI Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            label: 'Total Candidates',
            value: kpiStats.total,
            hint: 'Click to view all',
            icon: Users,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
            onClick: () => { setStatusFilter(''); setExamFilter(''); },
            active: !statusFilter && !examFilter,
          },
          {
            label: 'Active Accounts',
            value: kpiStats.active,
            hint: 'Approved & ready',
            icon: UserCheck,
            tone: 'bg-teal-50 text-teal-700 border-teal-200/70',
            onClick: () => { setStatusFilter('ACTIVE'); setExamFilter(''); },
            active: statusFilter === 'ACTIVE',
          },
          {
            label: 'Pending Approval',
            value: kpiStats.pending,
            hint: 'Needs verification',
            icon: UserPlus,
            tone: kpiStats.pending > 0
              ? 'bg-amber-50 text-amber-700 border-amber-300'
              : 'bg-slate-50 text-slate-600 border-slate-200',
            onClick: () => { setStatusFilter('PENDING_APPROVAL'); setExamFilter(''); },
            active: statusFilter === 'PENDING_APPROVAL',
          },
          {
            label: 'No Exam Assigned',
            value: kpiStats.unassigned,
            hint: 'Assign to unlock test',
            icon: UserX,
            tone: kpiStats.unassigned > 0
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-slate-50 text-slate-600 border-slate-200',
            onClick: () => { setExamFilter('unassigned'); setStatusFilter(''); },
            active: examFilter === 'unassigned',
          },
          {
            label: 'Average CGPA',
            value: kpiStats.avgCgpa,
            hint: 'Across registered pool',
            icon: GraduationCap,
            tone: 'bg-violet-50 text-violet-700 border-violet-200/70',
            onClick: null,
            active: false,
          },
        ].map(({ label, value, hint, icon: Icon, tone, onClick, active }) => {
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
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {label}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">{hint}</p>
              </div>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
            </Tag>
          );
        })}
      </div>

      <Card title="Graduation cohorts">
        {cohortBreakdown.length ? (
          <div className="flex flex-wrap gap-2">
            {cohortBreakdown.map(([year, count]) => (
              <button
                key={year}
                type="button"
                onClick={() => {
                  setYearFilter(year);
                  setPage(1);
                }}
                aria-pressed={yearFilter === year}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  yearFilter === year
                    ? 'border-diaspark-600 bg-diaspark-50 text-diaspark-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-diaspark-300'
                }`}
              >
                Class of {year} <strong className="ml-1">{count}</strong>
              </button>
            ))}
            {yearFilter && (
              <button type="button" onClick={() => setYearFilter('')} className="px-2 text-xs font-semibold text-slate-500 hover:text-slate-800">
                Clear cohort
              </button>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Graduation cohorts will appear when candidate records include graduation years.</p>
        )}
      </Card>

      {/* Assign Exam Modal */}
      {assignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Assign Exam to {assignModal.student.full_name}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Select which published exam(s) to assign. The student can start the exam immediately after.
            </p>
            <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {publishedExams.length === 0 && (
                <p className="text-sm text-amber-800">
                  No published exams available. Publish an exam first from Exam Management.
                </p>
              )}
              {publishedExams.map((exam) => (
                <label
                  key={exam.id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 hover:bg-diaspark-50"
                >
                  <input
                    type="checkbox"
                    checked={assigningExams.includes(exam.id)}
                    onChange={(e) =>
                      setAssigningExams((prev) =>
                        e.target.checked ? [...prev, exam.id] : prev.filter((id) => id !== exam.id),
                      )
                    }
                    className="h-4 w-4 rounded border-diaspark-600 text-diaspark-700"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{exam.title}</p>
                    <p className="text-xs text-slate-500">
                      {exam.exam_code} · {exam.duration_minutes} mins · {exam.total_questions} questions
                    </p>
                  </div>
                </label>
              ))}
            </div>
            {assignMsg && (
              <p className="mt-3 rounded-lg bg-diaspark-50 p-3 text-sm font-semibold text-diaspark-900">
                {assignMsg}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setAssignModal(null);
                  setAssignMsg('');
                }}
              >
                {assignMsg ? 'Close' : 'Skip for Now'}
              </Button>
              {!assignMsg && (
                <Button loading={assigning} disabled={assigningExams.length === 0} onClick={submitAssign}>
                  Assign Exam(s)
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare selected candidates"
        maxWidth="max-w-5xl"
      >
        {selectedStudents.length < 2 ? (
          <p className="text-sm text-slate-500">Select at least two candidates to compare their profiles.</p>
        ) : (
          <>
            <p className="mb-3 text-xs text-slate-500">
              Showing up to three selected candidates. Values come from their current profile records.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-2 pr-3 text-slate-500">Profile field</th>
                    {selectedStudents.slice(0, 3).map((student) => (
                      <th key={student.id} className="px-3 py-2 text-slate-800">{student.full_name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ['Candidate ID', 'student_code'],
                    ['Email', 'email'],
                    ['College', 'college_name'],
                    ['Branch', 'branch'],
                    ['Graduation year', 'graduation_year'],
                    ['CGPA', 'cgpa'],
                    ['Account status', 'account_status'],
                    ['Assigned exams', 'assigned_exam_ids'],
                  ].map(([label, key]) => (
                    <tr key={key}>
                      <th className="py-2 pr-3 font-semibold text-slate-600">{label}</th>
                      {selectedStudents.slice(0, 3).map((student) => (
                        <td key={student.id} className="px-3 py-2 text-slate-700">
                          {key === 'assigned_exam_ids'
                            ? (student.assigned_exam_ids || []).length
                            : (student[key] ?? '—')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>

      {/* Feature 3: Manual Add Candidate Modal */}
      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Add Candidate Manually"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateStudent} className="space-y-4">
          {createError && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              {createError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Full Name *
              <input
                required
                value={createForm.full_name}
                onChange={(e) => setCreateForm((p) => ({ ...p, full_name: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Email *
              <input
                required
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Mobile Number *
              <input
                required
                value={createForm.mobile_number}
                onChange={(e) => setCreateForm((p) => ({ ...p, mobile_number: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Temporary Password * (min 6 chars)
              <input
                required
                type="password"
                minLength={6}
                value={createForm.password}
                onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              College *
              <select
                required
                value={createForm.college_id}
                onChange={(e) => setCreateForm((p) => ({ ...p, college_id: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select college</option>
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Registration Number
              <input
                value={createForm.registration_number}
                onChange={(e) => setCreateForm((p) => ({ ...p, registration_number: e.target.value }))}
                placeholder="Auto-generated if blank"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Branch *
              <input
                required
                value={createForm.branch}
                onChange={(e) => setCreateForm((p) => ({ ...p, branch: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Graduation Year *
              <input
                required
                type="number"
                min="2020"
                max="2035"
                value={createForm.graduation_year}
                onChange={(e) => setCreateForm((p) => ({ ...p, graduation_year: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              CGPA (optional)
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={createForm.cgpa}
                onChange={(e) => setCreateForm((p) => ({ ...p, cgpa: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-slate-700">
              Assign Published Exam (optional)
              <select
                value={createForm.assigned_exam_id}
                onChange={(e) => setCreateForm((p) => ({ ...p, assigned_exam_id: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None for now</option>
                {publishedExams.map((exam) => (
                  <option key={exam.id} value={exam.id}>{exam.title}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create Candidate
            </Button>
          </div>
        </form>
      </Modal>

      {/* Feature 4: Bulk Excel Import Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Bulk Import Candidates (Excel)"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <div className="rounded-xl border border-diaspark-100 bg-diaspark-50/70 p-3.5 text-xs text-slate-700">
            <p className="font-bold text-diaspark-900">Required columns in .xlsx / .xls:</p>
            <p className="mt-1 font-mono text-[11px] text-slate-600">
              full_name, email, college_code, password, mobile_number, registration_number, branch, academic_year, graduation_year
            </p>
            <button
              type="button"
              onClick={downloadImportTemplate}
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-diaspark-800 hover:underline"
            >
              <Download className="h-3.5 w-3.5" />
              Download sample template (.csv)
            </button>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-7 text-center transition hover:border-diaspark-500 hover:bg-diaspark-50/30">
            <FileSpreadsheet className="h-8 w-8 text-diaspark-700" />
            <span className="mt-2 text-sm font-semibold text-slate-800">
              {importFile ? importFile.name : 'Choose an Excel file (.xlsx / .xls)'}
            </span>
            <span className="mt-1 text-xs text-slate-500">Duplicate emails or unknown college codes are skipped safely</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
            />
          </label>

          {importError && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              {importError}
            </p>
          )}
          {importResult && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Imported {importResult.created_count} candidate(s), skipped {importResult.skipped_count} row(s).
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setImportModalOpen(false)}>
              Close
            </Button>
            <Button type="submit" loading={importing} disabled={!importFile}>
              Upload & Import
            </Button>
          </div>
        </form>
      </Modal>

      {/* Feature 1: Slide-Over Candidate Detail Drawer */}
      {drawerStudent && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-br from-diaspark-900 to-diaspark-800 p-5 text-white">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-emerald-200">
                  {drawerStudent.student_code}
                </p>
                <h2 className="mt-1 truncate text-lg font-bold">{drawerStudent.full_name}</h2>
                <div className="mt-2">
                  <Badge tone={drawerStudent.account_status === 'ACTIVE' ? 'green' : 'amber'}>
                    {drawerStudent.account_status}
                  </Badge>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerStudent(null)}
                className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-2 text-slate-700">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-diaspark-700" />
                    <span className="truncate">{drawerStudent.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyEmail(drawerStudent)}
                    className="inline-flex shrink-0 items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-diaspark-700 ring-1 ring-slate-200 hover:bg-diaspark-50"
                  >
                    {copiedEmailId === drawerStudent.id ? (
                      <><Check className="h-3 w-3" /> Copied</>
                    ) : (
                      <><Copy className="h-3 w-3" /> Copy</>
                    )}
                  </button>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone className="h-3.5 w-3.5 text-diaspark-700" />
                  <span>{drawerStudent.mobile_number || '—'}</span>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Academic Profile
                </h3>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    ['College', drawerStudent.college_name],
                    ['Reg. Number', drawerStudent.registration_number],
                    ['Branch', drawerStudent.branch],
                    ['Academic Year', drawerStudent.academic_year],
                    ['Graduation Year', drawerStudent.graduation_year],
                    ['Semester', drawerStudent.semester || '—'],
                    ['CGPA', drawerStudent.cgpa ?? '—'],
                    ['10th / 12th', `${drawerStudent.marks_10th ?? '—'}% / ${drawerStudent.marks_12th ?? '—'}%`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">{k}</p>
                      <p className="mt-0.5 font-semibold text-slate-800">{v ?? '—'}</p>
                    </div>
                  ))}
                </div>
              </div>

              {drawerStudent.resume_url && (
                <a
                  href={drawerStudent.resume_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-diaspark-800 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Resume
                </a>
              )}

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Assigned Exams ({(drawerStudent.assigned_exam_ids || []).length})
                </h3>
                {(drawerStudent.assigned_exam_ids || []).length === 0 ? (
                  <p className="rounded-lg border border-dashed border-amber-300 bg-amber-50/60 p-3 text-xs text-amber-800">
                    No exams assigned yet. Assign a published exam so this candidate can begin.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {(drawerStudent.assigned_exam_ids || []).map((id) => {
                      const exam = publishedExams.find((e) => e.id === id);
                      return (
                        <li
                          key={id}
                          className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs"
                        >
                          <p className="font-bold text-emerald-950">
                            {exam?.title || `Exam #${id}`}
                          </p>
                          {exam && (
                            <p className="text-emerald-700">
                              {exam.exam_code} · {exam.duration_minutes} mins
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50 p-4">
              {drawerStudent.is_active ? (
                <>
                  <Button
                    className="flex-1"
                    size="sm"
                    onClick={() => {
                      setAssignModal({ student: drawerStudent });
                      setAssigningExams(publishedExams.map((e) => e.id));
                      setAssignMsg('');
                    }}
                  >
                    Assign Exam
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCandidateActive(drawerStudent, false)}
                  >
                    Deactivate
                  </Button>
                </>
              ) : (
                <Button className="w-full" size="sm" onClick={() => approveThenAssign(drawerStudent)}>
                  Approve & Assign Exam →
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {loadError && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>
      )}
      {profileChangeError && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {profileChangeError}
        </p>
      )}

      {/* Pending Approvals */}
      {students.some((s) => s.account_status === 'PENDING_APPROVAL') && (
        <Card title="New Google Registrations — Approval Required">
          <div className="space-y-4">
            {students
              .filter((s) => s.account_status === 'PENDING_APPROVAL')
              .map((student) => (
                <div key={student.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {student.student_code} · {student.full_name}
                      </p>
                      <p className="text-xs text-slate-600">
                        {student.email} · {student.mobile_number}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Submitted {new Date(student.created_at).toLocaleString()}
                      </p>
                    </div>
                    <Badge tone="amber">PENDING APPROVAL</Badge>
                  </div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      ['College', student.college_name],
                      ['Reg. Number', student.registration_number],
                      ['Branch', student.branch],
                      ['Academic Year', student.academic_year],
                      ['Graduation Year', student.graduation_year],
                      ['CGPA', student.cgpa],
                      ['Semester', student.semester],
                      ['10th / 12th', `${student.marks_10th ?? '—'}% / ${student.marks_12th ?? '—'}%`],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                        <p className="font-semibold text-slate-700">{label}</p>
                        <p className="mt-1 text-slate-600">{value ?? '—'}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-medium text-amber-800">
                      After approval you must also assign an exam — otherwise the student sees no exam button.
                    </p>
                    <Button size="sm" onClick={() => approveThenAssign(student)}>
                      Approve & Assign Exam →
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        </Card>
      )}

      {/* Profile Change Requests */}
      {profileChangeRequests.length > 0 && (
        <Card title="Student Profile Changes — Approval Required">
          <div className="space-y-4">
            {profileChangeRequests.map((request) => (
              <div key={request.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {request.student_code} · {request.full_name}
                    </p>
                    <p className="text-xs text-slate-600">{request.email}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Submitted {new Date(request.submitted_at).toLocaleString()}
                    </p>
                  </div>
                  <Badge tone="amber">PENDING REVIEW</Badge>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {profileChangeFields.map(([key, label]) => {
                    const displayKey = key === 'college_id' ? 'college_name' : key;
                    const current = request.current_values?.[displayKey];
                    const proposed = request.proposed_values?.[displayKey];
                    return (
                      <div key={key} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                        <p className="font-semibold text-slate-700">{label}</p>
                        <p className="mt-1 text-slate-500">Current: {current ?? '—'}</p>
                        <p className="text-diaspark-800">Requested: {proposed ?? '—'}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => reviewProfileChange(request.id, 'REJECT')}>
                    Reject
                  </Button>
                  <Button size="sm" onClick={() => reviewProfileChange(request.id, 'APPROVE')}>
                    Approve Changes
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Students Table */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, email, or Candidate ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={collegeFilter}
            onChange={(e) => setCollegeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Colleges</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <Button variant="secondary" onClick={load}>Filter</Button>
          <Button
            variant="outline"
            disabled={pageCandidateIds.length === 0}
            onClick={togglePageSelection}
          >
            {pageSelected ? 'Clear page selection' : `Select page (${pageCandidateIds.length})`}
          </Button>
          {hasFilters && (
            <Button variant="ghost" onClick={resetAllFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-3">
          <select
            aria-label="Load saved candidate filters"
            value={selectedCandidateView}
            onChange={(event) => {
              setSelectedCandidateView(event.target.value);
              applyCandidateView(event.target.value);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="">Saved filter views</option>
            {savedCandidateViews.map((view) => <option key={view.name} value={view.name}>{view.name}</option>)}
          </select>
          <input
            value={candidateViewName}
            onChange={(event) => setCandidateViewName(event.target.value)}
            aria-label="Name the current candidate filters"
            placeholder="Name current filters"
            className="w-44 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          />
          <Button size="sm" disabled={!candidateViewName.trim()} onClick={saveCandidateView}>Save view</Button>
          {selectedCandidateView && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const next = savedCandidateViews.filter((view) => view.name !== selectedCandidateView);
                setSavedCandidateViews(next);
                window.localStorage.setItem('diaspark.students.savedViews', JSON.stringify(next));
                setSelectedCandidateView('');
              }}
            >
              Delete view
            </Button>
          )}
          <label className="ml-auto flex items-center gap-2 text-xs font-medium text-slate-600">
            Registration
            <select
              aria-label="Sort candidates by registration date"
              value={sortConfig?.key === 'created_at' ? sortConfig.direction : ''}
              onChange={(event) => setSortConfig(event.target.value ? { key: 'created_at', direction: event.target.value } : null)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">Default order</option>
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </label>
        </div>

        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="PENDING_APPROVAL">Pending approval</option>
          </select>
          <select
            aria-label="Filter by branch"
            value={branchFilter}
            onChange={(event) => setBranchFilter(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All branches</option>
            {[...new Set(students.map((student) => student.branch).filter(Boolean))]
              .sort((a, b) => a.localeCompare(b))
              .map((branch) => (
                <option key={branch} value={branch}>{branch}</option>
              ))}
          </select>
          <select
            aria-label="Filter by graduation year"
            value={yearFilter}
            onChange={(event) => setYearFilter(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All graduation years</option>
            {[...new Set(students.map((student) => student.graduation_year).filter(Boolean))]
              .sort((a, b) => a - b)
              .map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
          </select>
          <select
            aria-label="Filter by exam assignment"
            value={examFilter}
            onChange={(event) => setExamFilter(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Any exam assignment</option>
            <option value="unassigned">No exam assigned</option>
            {publishedExams.map((exam) => (
              <option key={exam.id} value={exam.id}>{exam.title}</option>
            ))}
          </select>
          <label className="grid gap-1 text-[10px] font-semibold text-slate-500">
            Minimum CGPA
            <input
              type="number"
              min="0"
              max="10"
              step="0.01"
              value={cgpaMin}
              onChange={(event) => setCgpaMin(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </label>
          <label className="grid gap-1 text-[10px] font-semibold text-slate-500">
            Maximum CGPA
            <input
              type="number"
              min="0"
              max="10"
              step="0.01"
              value={cgpaMax}
              onChange={(event) => setCgpaMax(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </label>
          <select
            aria-label="Filter by profile completeness"
            value={profileCompletenessFilter}
            onChange={(event) => setProfileCompletenessFilter(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All profile statuses</option>
            <option value="incomplete">Incomplete profile</option>
            <option value="complete">Complete profile</option>
          </select>
        </div>
        {invalidCgpaRange && (
          <p role="alert" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            Minimum CGPA must be less than or equal to maximum CGPA.
          </p>
        )}

        {(bulkAssignMessage || bulkDeactivateMsg) && (
          <p role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {bulkAssignMessage || bulkDeactivateMsg}
          </p>
        )}
        {bulkAssignError && (
          <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {bulkAssignError}
          </p>
        )}

        {/* Feature 2: Enhanced Bulk Action Toolbar */}
        {selectedStudentIds.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-diaspark-200 bg-diaspark-50 p-3">
            <span className="text-sm font-semibold text-diaspark-900">
              {selectedStudentIds.length} candidate(s) selected
            </span>
            <Button size="sm" variant="outline" onClick={() => setCompareOpen(true)} disabled={selectedStudentIds.length < 2}>
              Compare profiles
            </Button>
            <Button size="sm" variant="outline" onClick={copySelectedEmails}>
              Copy selected emails
            </Button>
            <Button size="sm" variant="outline" onClick={openSelectedEmailDraft}>
              <Mail className="h-3.5 w-3.5" />
              Draft BCC email
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => exportCandidates(selectedStudents, 'selected-candidates')}
            >
              <Download className="h-3.5 w-3.5" />
              Export selected
            </Button>
            {selectedActiveIds.length > 0 && (
              <>
                <select
                  aria-label="Select exam for bulk assignment"
                  value={bulkExamId}
                  onChange={(event) => setBulkExamId(event.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">Choose a published exam</option>
                  {publishedExams.map((exam) => (
                    <option key={exam.id} value={exam.id}>{exam.title}</option>
                  ))}
                </select>
                <Button
                  size="sm"
                  loading={bulkAssigning}
                  disabled={!bulkExamId || bulkDeactivating}
                  onClick={submitBulkAssign}
                >
                  Assign ({selectedActiveIds.length})
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="secondary"
              loading={bulkDeactivating}
              disabled={bulkAssigning}
              onClick={() => submitBulkStatus('ACTIVE')}
            >
              Bulk Activate
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={bulkDeactivating}
              disabled={bulkAssigning}
              onClick={() => submitBulkStatus('INACTIVE')}
            >
              Bulk Deactivate
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={bulkAssigning || bulkDeactivating}
              onClick={() => setSelectedStudentIds([])}
            >
              Clear
            </Button>
          </div>
        )}
        {selectionActionMessage && (
          <p role="status" className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700">
            {selectionActionMessage}
          </p>
        )}

        {loading ? (
          <Spinner label="Loading candidates..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-diaspark-50/70 text-xs font-semibold uppercase text-diaspark-900">
                    <th className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all candidates matching these filters"
                        checked={allCandidatesSelected}
                        onChange={toggleVisibleSelection}
                        disabled={selectableCandidateIds.length === 0}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </th>
                    {[
                      ['student_code', 'Candidate ID'],
                      ['full_name', 'Name & Email'],
                      ['college_name', 'College'],
                      ['branch_year', 'Branch / Year'],
                      ['registration_number', 'Reg. No'],
                      ['account_status', 'Status'],
                      ['created_at', 'Registered'],
                    ].map(([key, label]) => (
                      <th
                        key={key}
                        aria-sort={
                          sortConfig?.key === key
                            ? sortConfig.direction === 'asc'
                              ? 'ascending'
                              : 'descending'
                            : 'none'
                        }
                        className="px-4 py-3"
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort(key)}
                          className="hover:text-diaspark-700"
                        >
                          {label}
                          {sortConfig?.key === key ? (sortConfig.direction === 'asc' ? ' ↑' : ' ↓') : ''}
                        </button>
                      </th>
                    ))}
                    <th className="px-4 py-3">Profile</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-8 text-center text-sm text-slate-500">
                        No candidates match these filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedCandidates.map((student) => (
                      <tr key={student.id} className="hover:bg-diaspark-50/30">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${student.full_name}`}
                            checked={selectedStudentIds.includes(student.id)}
                            onChange={() => toggleCandidateSelection(student.id)}
                            className="h-4 w-4 rounded border-slate-300"
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-diaspark-800">
                          {student.student_code}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setDrawerStudent(student)}
                            className="text-left font-semibold text-slate-900 hover:text-diaspark-700 hover:underline"
                          >
                            {student.full_name}
                          </button>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span>{student.email}</span>
                            <button
                              type="button"
                              onClick={() => copyEmail(student)}
                              title="Copy email"
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-diaspark-700"
                            >
                              {copiedEmailId === student.id ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{student.college_name}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {student.branch} • {student.graduation_year}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{student.registration_number}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <Badge tone={student.account_status === 'ACTIVE' ? 'green' : 'amber'}>
                              {student.account_status === 'PENDING_APPROVAL'
                                ? 'PENDING'
                                : student.account_status}
                            </Badge>
                            <span className="text-[10px] text-slate-400">
                              {(student.assigned_exam_ids || []).length} exam(s)
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {student.created_at ? new Date(student.created_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-4 py-3">
                          {(() => {
                            const missing = missingCandidateFields(student);
                            const completion = Math.round(((candidateProfileFields.length - missing.length) / candidateProfileFields.length) * 100);
                            return (
                              <span
                                title={missing.length ? `Missing: ${missing.join(', ')}` : 'Required profile fields are complete'}
                                className={`whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-bold ${
                                  missing.length ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'
                                }`}
                              >
                                {completion}% complete
                              </span>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              title="View full profile"
                              onClick={() => setDrawerStudent(student)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {student.is_active ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setAssignModal({ student });
                                    setAssigningExams(publishedExams.map((exam) => exam.id));
                                    setAssignMsg('');
                                  }}
                                >
                                  Assign Exam
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setCandidateActive(student, false)}
                                >
                                  Deactivate
                                </Button>
                              </>
                            ) : (
                              <Button size="sm" onClick={() => approveThenAssign(student)}>
                                Approve & Assign →
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Feature 5: Pagination Controls */}
            {sortedCandidates.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <span>
                    Showing{' '}
                    <strong>{(currentPage - 1) * pageSize + 1}</strong>–
                    <strong>{Math.min(currentPage * pageSize, sortedCandidates.length)}</strong> of{' '}
                    <strong>{sortedCandidates.length}</strong> candidate(s)
                  </span>
                  <select
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                  >
                    {[10, 25, 50, 100].map((size) => (
                      <option key={size} value={size}>{size} / page</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <span className="px-2 font-semibold text-slate-700">
                    Page {currentPage} / {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

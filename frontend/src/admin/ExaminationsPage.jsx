import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, CheckCircle2, Download, Eye, FileUp, Pencil, Plus, RotateCcw, Search, Trash2, Upload, UserPlus, Users } from 'lucide-react';
import { adminSystemApi, drivesApi, examsApi, questionsApi, studentsApi } from '../services/endpoints';
import { Badge, Button, Card, Modal, PageHeader, Spinner, StatCard } from '../components/UI';
import { formatDateTime } from '../utils/formatters';
import { downloadCsv } from '../utils/dataTable';

const toDateTimeLocal = (date) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

const createInitialForm = () => {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start);
  end.setHours(end.getHours() + 8);

  return {
    drive_id: '',
    title: '',
    exam_code: '',
    description: '',
    instructions: '',
    duration_minutes: 30,
    total_questions: 6,
    total_marks: 12,
    passing_marks: 6,
    start_window: toDateTimeLocal(start),
    end_window: toDateTimeLocal(end),
    question_rules: [],
  };
};

const weekdayFor = (value) => {
  if (!value) return 'Select a date to see its day';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Select a date to see its day'
    : date.toLocaleDateString('en-IN', { weekday: 'long' });
};

const formatScheduleDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return formatDateTime(value);
  return date.toLocaleString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getRequestErrorMessage = (error) => {
  const body = error.response?.data;
  const detail = body && typeof body === 'object' ? body.detail : body;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => (typeof item === 'string' ? item : item.msg || JSON.stringify(item)))
      .join('; ');
  }
  if (error.response?.status) return `Request failed with HTTP ${error.response.status}.`;
  return error.message || 'Unknown error.';
};

export default function ExaminationsPage() {
  const [exams, setExams] = useState([]);
  const [drives, setDrives] = useState([]);
  const [categories, setCategories] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [assignExam, setAssignExam] = useState(null);
  const [editingExamId, setEditingExamId] = useState(null);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [form, setForm] = useState(createInitialForm);
  const [paperFile, setPaperFile] = useState(null);
  const [createdExamId, setCreatedExamId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortNewest, setSortNewest] = useState(true);
  const [selectedExam, setSelectedExam] = useState(null);
  const [pageError, setPageError] = useState('');
  const [driveFilter, setDriveFilter] = useState('');
  const [windowFilter, setWindowFilter] = useState('');
  const [paperFilter, setPaperFilter] = useState('');
  const [readinessFilter, setReadinessFilter] = useState('');
  const [conflictOnly, setConflictOnly] = useState(false);
  const [quotaFilter, setQuotaFilter] = useState(false);
  const [soonestFirst, setSoonestFirst] = useState(false);
  const [rosterExam, setRosterExam] = useState(null);
  const [roster, setRoster] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterStatus, setRosterStatus] = useState('');
  const [assignError, setAssignError] = useState('');

  const load = () => {
    setLoading(true);
    setPageError('');
    Promise.all([
      examsApi.list({ include_archived: true }),
      drivesApi.list(),
      questionsApi.categories(),
      studentsApi.list(),
    ])
      .then(([eRes, dRes, cRes, sRes]) => {
        setExams(eRes.data || []);
        setDrives(dRes.data || []);
        setCategories(cRes.data || []);
        setStudents(sRes.data || []);
      })
      .catch((err) => setPageError(getRequestErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const addRule = () => {
    if (categories.length === 0) return;
    setForm((prev) => ({
      ...prev,
      question_rules: [
        ...prev.question_rules,
        { category_id: categories[0].id, difficulty: '', question_count: 1 },
      ],
    }));
  };

  const openCreateModal = () => {
    setForm(createInitialForm());
    setPaperFile(null);
    setCreatedExamId(null);
    setEditingExamId(null);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (exam) => {
    setForm({
      ...createInitialForm(),
      drive_id: exam.drive_id,
      title: exam.title,
      exam_code: exam.exam_code,
      description: exam.description || '',
      instructions: exam.instructions || '',
      duration_minutes: exam.duration_minutes,
      total_questions: exam.total_questions,
      total_marks: exam.total_marks,
      passing_marks: exam.passing_marks,
      start_window: exam.start_window.slice(0, 16),
      end_window: exam.end_window.slice(0, 16),
      question_rules: (exam.question_rules || []).map((rule) => ({
        ...rule,
        difficulty: rule.difficulty || '',
      })),
    });
    setPaperFile(null);
    setCreatedExamId(null);
    setEditingExamId(exam.id);
    setError('');
    setModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const normalizedExamCode = form.exam_code.trim().toLowerCase();
    const existingExam = exams.find(
      (exam) => exam.exam_code.trim().toLowerCase() === normalizedExamCode
    );
    if (!editingExamId && !createdExamId && existingExam) {
      setError(
        `Exam code already exists. Use a different code, or edit this exam to retry its paper upload.`
      );
      return;
    }

    const startWindow = new Date(form.start_window);
    const endWindow = new Date(form.end_window);
    if (
      Number.isNaN(startWindow.getTime()) ||
      Number.isNaN(endWindow.getTime()) ||
      endWindow <= startWindow
    ) {
      setError('Window Closes must be later than Exam Date & Start Time.');
      return;
    }

    setSaving(true);
    setError('');
    let examId = createdExamId || editingExamId;
    let paperUploadStarted = false;
    try {
      const examData = {
        ...form,
        exam_code: form.exam_code.trim(),
        duration_minutes: Number(form.duration_minutes),
        total_questions: Number(form.total_questions),
        total_marks: Number(form.total_marks),
        passing_marks: Number(form.passing_marks),
        question_rules: form.question_rules.map((r) => ({
          category_id: r.category_id,
          difficulty: r.difficulty || null,
          question_count: Number(r.question_count),
        })),
      };
      if (editingExamId) {
        await examsApi.update(editingExamId, examData);
      } else if (!examId) {
        const response = await examsApi.create(examData);
        examId = response.data.id;
        setCreatedExamId(examId);
      }
      if (paperFile) {
        paperUploadStarted = true;
        await examsApi.uploadPaper(examId, paperFile);
      }
      setModalOpen(false);
      setPaperFile(null);
      setCreatedExamId(null);
      setEditingExamId(null);
      load();
    } catch (err) {
      const detail = getRequestErrorMessage(err);
      if (
        editingExamId &&
        !paperUploadStarted &&
        detail?.includes('after a candidate attempt has started')
      ) {
        setError(
          'No changes were saved and the paper was not uploaded. A candidate has already started this exam. Create a new examination to use a different paper; existing attempts and results remain unchanged.'
        );
      } else if (paperUploadStarted && examId) {
        const uploadError =
          err.response?.status === 409
            ? 'A candidate has already started this exam, so its paper cannot be changed. Create a new examination and upload the paper before assigning or publishing it.'
            : detail;
        setError(
          `Exam ${editingExamId ? 'updated' : 'created'}, but the paper upload failed: ${uploadError}`
        );
      } else {
        setError(detail || `Could not ${editingExamId ? 'update' : 'create'} examination.`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (id) => {
    try {
      await examsApi.publish(id);
      load();
    } catch (err) {
      setPageError(getRequestErrorMessage(err));
    }
  };

  const handleArchive = async (exam) => {
    if (!window.confirm(
      `Delete "${exam.title}" from the application? It will be removed from this page and candidate views. Its exam, assignments, attempts, and results will remain in the database.`
    )) {
      return;
    }
    try {
      await examsApi.archive(exam.id);
      load();
    } catch (requestError) {
      window.alert(getRequestErrorMessage(requestError));
    }
  };

  const handleAssign = async () => {
    if (!assignExam || selectedStudents.length === 0) return;
    setAssignError('');
    try {
      await examsApi.assignStudents(assignExam.id, selectedStudents);
      setAssignExam(null);
      setSelectedStudents([]);
      load();
    } catch (err) {
      setAssignError(getRequestErrorMessage(err));
    }
  };

  const handleRestore = async (exam) => {
    try {
      await examsApi.restore(exam.id);
      load();
    } catch (err) {
      setPageError(getRequestErrorMessage(err));
    }
  };

  const handleUploadAnswerKey = async (exam, file) => {
    if (!file) return;
    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      setPageError('Answer keys must be uploaded as an XLSX or XLS workbook.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setPageError('Answer-key workbooks must be 20 MB or smaller.');
      return;
    }
    setPageError('');
    try {
      await examsApi.uploadPaperAnswerKey(exam.id, file);
      load();
    } catch (err) {
      setPageError(getRequestErrorMessage(err));
    }
  };

  const openRoster = async (exam) => {
    setRosterExam(exam);
    setRoster([]);
    setRosterSearch('');
    setRosterStatus('');
    setRosterError('');
    setRosterLoading(true);
    try {
      const response = await adminSystemApi.examAssignedStudents(exam.id);
      setRoster(response.data || []);
    } catch (err) {
      setRosterError(getRequestErrorMessage(err));
    } finally {
      setRosterLoading(false);
    }
  };

  const duplicateExam = (exam) => {
    const start = new Date(exam.start_window);
    const end = new Date(exam.end_window);
    start.setDate(start.getDate() + 1);
    end.setDate(end.getDate() + 1);
    setForm({
      drive_id: String(exam.drive_id),
      title: `${exam.title} (Copy)`,
      exam_code: `${exam.exam_code}-COPY`,
      description: exam.description || '',
      instructions: exam.instructions || '',
      duration_minutes: exam.duration_minutes,
      total_questions: exam.total_questions,
      total_marks: exam.total_marks,
      passing_marks: exam.passing_marks,
      start_window: toDateTimeLocal(start),
      end_window: toDateTimeLocal(end),
      question_rules: (exam.question_rules || []).map((rule) => ({
        ...rule,
        difficulty: rule.difficulty || '',
      })),
    });
    setPaperFile(null);
    setCreatedExamId(null);
    setEditingExamId(null);
    setError('');
    setModalOpen(true);
  };

  const handleDownloadPaper = async (exam) => {
    try {
      const response = await examsApi.downloadPaper(exam.id);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = exam.paper_file_name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      window.alert(err.response?.data?.detail || 'Could not download the examination paper.');
    }
  };

  const handleRemovePaper = async (exam) => {
    if (!window.confirm('Remove this paper from the exam? The archived file and its database history will be kept.')) {
      return;
    }
    try {
      await examsApi.removePaper(exam.id);
      load();
    } catch (err) {
      window.alert(err.response?.data?.detail || 'Could not remove the examination paper.');
    }
  };

  const editingExam = exams.find((exam) => exam.id === editingExamId);
  const scoreFieldsLocked = Boolean(
    editingExamId && editingExam && editingExam.paper_answer_key_count
  );
  const filteredExams = useMemo(() => {
    const query = search.trim().toLowerCase();
    const now = Date.now();
    const hasConflict = (exam) => exam.status !== 'ARCHIVED' && exams.some((other) => {
      if (other.status === 'ARCHIVED' || other.id === exam.id || String(other.drive_id) !== String(exam.drive_id)) return false;
      return new Date(exam.start_window).getTime() < new Date(other.end_window).getTime()
        && new Date(exam.end_window).getTime() > new Date(other.start_window).getTime();
    });
    const quotaMismatch = (exam) => {
      const rules = exam.question_rules || [];
      return rules.length > 0 && rules.reduce((sum, rule) => sum + Number(rule.question_count || 0), 0) !== Number(exam.total_questions);
    };
    return exams
      .filter((exam) => {
        const matchesSearch = !query
          || `${exam.exam_code} ${exam.title} ${exam.description || ''}`.toLowerCase().includes(query);
        const matchesStatus = !statusFilter
          || (statusFilter === 'PUBLISHED' ? exam.is_published : !exam.is_published);
        const matchesDrive = !driveFilter || String(exam.drive_id) === String(driveFilter);
        const start = new Date(exam.start_window).getTime();
        const end = new Date(exam.end_window).getTime();
        const matchesWindow = !windowFilter
          || (windowFilter === 'UPCOMING' && start > now)
          || (windowFilter === 'OPEN' && start <= now && end >= now)
          || (windowFilter === 'ENDED' && end < now);
        const matchesPaper = !paperFilter
          || (paperFilter === 'HAS_PAPER' && Boolean(exam.paper_file_name))
          || (paperFilter === 'NO_PAPER' && !exam.paper_file_name);
        const matchesReadiness = !readinessFilter
          || (readinessFilter === 'READY' && exam.paper_exam_ready)
          || (readinessFilter === 'NOT_READY' && !exam.paper_exam_ready);
        const matchesConflict = !conflictOnly || hasConflict(exam);
        const matchesQuota = !quotaFilter || quotaMismatch(exam);
        return matchesSearch && matchesStatus && matchesDrive && matchesWindow
          && matchesPaper && matchesReadiness && matchesConflict && matchesQuota;
      })
      .sort((a, b) => {
        const diff = new Date(soonestFirst ? a.start_window : (a.created_at || a.start_window)).getTime()
          - new Date(soonestFirst ? b.start_window : (b.created_at || b.start_window)).getTime();
        return soonestFirst ? diff : (sortNewest ? -diff : diff);
      });
  }, [exams, search, statusFilter, driveFilter, windowFilter, paperFilter, readinessFilter, conflictOnly, quotaFilter, sortNewest, soonestFirst]);

  const visibleRoster = useMemo(() => {
    const query = rosterSearch.trim().toLowerCase();
    return roster.filter((candidate) => {
      const matchesSearch = !query
        || `${candidate.full_name || ''} ${candidate.student_code || ''} ${candidate.email || ''}`.toLowerCase().includes(query);
      const status = candidate.result?.pass_fail_status || candidate.attempt_status || candidate.assignment_status || 'ASSIGNED';
      return matchesSearch && (!rosterStatus || status.toUpperCase() === rosterStatus);
    });
  }, [roster, rosterSearch, rosterStatus]);

  const exportRoster = () => {
    if (!rosterExam) return;
    downloadCsv(`${rosterExam.exam_code}-candidates.csv`, visibleRoster.map((candidate) => ({
      Student_Code: candidate.student_code || '',
      Name: candidate.full_name || '',
      Email: candidate.email || '',
      Assignment_Status: candidate.assignment_status || '',
      Attempt_Status: candidate.attempt_status || 'NOT_STARTED',
      Result: candidate.result?.pass_fail_status || '',
      Marks: candidate.result ? `${candidate.result.obtained_marks}/${candidate.result.total_marks}` : '',
      Percentage: candidate.result?.percentage ?? '',
    })));
  };

  const hasScheduleConflict = (exam) => exam.status !== 'ARCHIVED' && exams.some((other) => {
    if (other.status === 'ARCHIVED' || other.id === exam.id || String(other.drive_id) !== String(exam.drive_id)) return false;
    return new Date(exam.start_window).getTime() < new Date(other.end_window).getTime()
      && new Date(exam.end_window).getTime() > new Date(other.start_window).getTime();
  });
  const hasQuestionQuotaMismatch = (exam) => {
    const rules = exam.question_rules || [];
    return rules.length > 0 && rules.reduce((sum, rule) => sum + Number(rule.question_count || 0), 0) !== Number(exam.total_questions);
  };

  const exportExams = () => {
    downloadCsv('examinations.csv', filteredExams.map((exam) => ({
      Exam_Code: exam.exam_code,
      Title: exam.title,
      Status: exam.is_published ? 'Published' : exam.status,
      Duration_Minutes: exam.duration_minutes,
      Questions: exam.total_questions,
      Total_Marks: exam.total_marks,
      Passing_Marks: exam.passing_marks,
      Start_Window: exam.start_window,
      End_Window: exam.end_window,
    })));
  };

  if (loading) return <Spinner label="Loading examinations..." />;

  return (
    <div>
      <PageHeader
        title="Examinations & Random Paper Rules"
        subtitle="Create aptitude and technical assessments, configure random category quotas, publish, and assign candidates."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={exportExams} disabled={filteredExams.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Create Examination
            </Button>
          </div>
        }
      />

      {pageError && <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><span>{pageError}</span><Button variant="outline" size="sm" onClick={load}>Retry</Button></div>}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Exams" value={exams.length} hint="All examinations" />
        <StatCard label="Published" value={exams.filter((exam) => exam.is_published).length} hint="Available to candidates" tone="emerald" />
        <StatCard label="Draft / Archived" value={exams.filter((exam) => !exam.is_published).length} hint="Not live" tone="amber" />
        <StatCard label="Filtered" value={filteredExams.length} hint="Matching current view" tone="slate" />
      </div>

      <div className="mb-4 grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_140px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exam code or title..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft / Archived</option>
        </select>
        <Button variant="outline" onClick={() => { setSoonestFirst(false); setSortNewest((value) => !value); }}>
          Sort {sortNewest ? 'Newest' : 'Oldest'}
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select value={driveFilter} onChange={(e) => setDriveFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter examinations by campus drive">
          <option value="">All Campus Drives</option>
          {drives.map((drive) => <option key={drive.id} value={drive.id}>{drive.title}</option>)}
        </select>
        <select value={windowFilter} onChange={(e) => setWindowFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter examinations by schedule window">
          <option value="">All Exam Windows</option>
          <option value="UPCOMING">Upcoming</option>
          <option value="OPEN">Currently open</option>
          <option value="ENDED">Window ended</option>
        </select>
        <select value={paperFilter} onChange={(e) => setPaperFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter by paper upload">
          <option value="">Paper: Any</option>
          <option value="HAS_PAPER">Paper uploaded</option>
          <option value="NO_PAPER">Paper missing</option>
        </select>
        <select value={readinessFilter} onChange={(e) => setReadinessFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter by paper exam readiness">
          <option value="">Paper mode: Any</option>
          <option value="READY">Ready for paper mode</option>
          <option value="NOT_READY">Needs paper/key setup</option>
        </select>
        <Button variant={conflictOnly ? 'secondary' : 'outline'} onClick={() => setConflictOnly((value) => !value)} title="Show only overlapping exam windows on the same drive">
          <AlertTriangle className="h-3.5 w-3.5" /> {conflictOnly ? 'Showing conflicts' : 'Schedule conflicts'}
        </Button>
        <Button variant={quotaFilter ? 'secondary' : 'outline'} onClick={() => setQuotaFilter((value) => !value)} title="Show exams where category quotas do not equal the question total">
          {quotaFilter ? 'Quota issues only' : 'Question quota check'}
        </Button>
        <Button variant="outline" onClick={() => setSoonestFirst((value) => !value)} title="Sort by scheduled start time">
          {soonestFirst ? 'Soonest start first' : 'Sort by exam date'}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filteredExams.map((ex) => (
          <Card key={ex.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-diaspark-700">{ex.exam_code}</span>
                <h3 className="mt-0.5 text-lg font-bold text-slate-900">{ex.title}</h3>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge tone={ex.status === 'ARCHIVED' ? 'red' : ex.is_published ? 'green' : 'amber'}>
                  {ex.status === 'ARCHIVED' ? 'Archived' : ex.is_published ? 'Published' : ex.status}
                </Badge>
                {hasScheduleConflict(ex) && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700"><AlertTriangle className="h-3 w-3" />Overlapping window</span>}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 bg-diaspark-50/50 p-3 rounded-xl">
              <div>Duration: {ex.duration_minutes} mins</div>
              <div>Questions: {ex.total_questions}</div>
              <div>Total Marks: {ex.total_marks}</div>
              <div>Passing Marks: {ex.passing_marks}</div>
              <div className="col-span-2 text-slate-500">
                Window (IST): {formatScheduleDateTime(ex.start_window)} – {formatScheduleDateTime(ex.end_window)}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-xs text-slate-600" title={ex.paper_file_name || ''}>
                {ex.paper_file_name ? `Examination paper: ${ex.paper_file_name}` : 'No examination paper uploaded'}
                {ex.paper_version_count > 0 && ` · ${ex.paper_version_count} saved version${ex.paper_version_count === 1 ? '' : 's'}`}
              </span>
              <div className="flex items-center gap-2">
                {ex.paper_file_name && (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDownloadPaper(ex)}
                      aria-label={`Download ${ex.paper_file_name}`}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => handleRemovePaper(ex)}
                      aria-label={`Remove ${ex.paper_file_name} from this exam`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </>
                )}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className={`text-xs ${ex.paper_exam_ready ? 'text-emerald-700' : 'text-amber-700'}`}>
                Answer key: {ex.paper_answer_key_count || 0}/{ex.total_questions}
                {ex.paper_exam_ready ? ' · Ready for paper mode' : ' · MCQ answer key required'}
              </span>
              {hasQuestionQuotaMismatch(ex) && <span className="text-xs font-semibold text-red-700">Category quotas total {(ex.question_rules || []).reduce((sum, rule) => sum + Number(rule.question_count || 0), 0)}; expected {ex.total_questions}</span>}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <>
                {ex.status === 'ARCHIVED' ? (
                  <Button size="sm" variant="secondary" onClick={() => handleRestore(ex)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Restore Exam
                  </Button>
                ) : !ex.is_published ? (
                  <Button size="sm" onClick={() => handlePublish(ex.id)}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Publish Exam
                  </Button>
                ) : (
                  <span className="text-xs font-semibold text-diaspark-700">Live for Assigned Students</span>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedExam(ex)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Details
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openEditModal(ex)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button variant="outline" size="sm" onClick={() => duplicateExam(ex)} title="Create a new exam using this configuration">
                  <Plus className="h-3.5 w-3.5" /> Duplicate Setup
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setAssignExam(ex);
                    setSelectedStudents([]);
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Assign Students
                </Button>
                <Button variant="outline" size="sm" onClick={() => openRoster(ex)} title="View assigned candidate status and results">
                  <Users className="h-3.5 w-3.5" /> Candidates
                </Button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50" title="Upload an XLS or XLSX answer-key workbook">
                  <Upload className="h-3.5 w-3.5" /> Upload Answer Key
                  <input type="file" accept=".xlsx,.xls" className="sr-only" onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    handleUploadAnswerKey(ex, file);
                  }} />
                </label>
                {ex.is_published && new Date(ex.end_window).getTime() <= Date.now() && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleArchive(ex)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                )}
              </>
            </div>
          </Card>
        ))}
        {filteredExams.length === 0 && <Card><p className="py-5 text-center text-sm text-slate-500">No examinations match the selected filters.</p></Card>}
      </div>

      <Modal open={Boolean(selectedExam)} onClose={() => setSelectedExam(null)} title="Examination Details">
        {selectedExam && (
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div><p className="text-xs text-slate-500">Exam Code</p><p className="mt-1 font-semibold">{selectedExam.exam_code}</p></div>
            <div><p className="text-xs text-slate-500">Status</p><p className="mt-1"><Badge tone={selectedExam.is_published ? 'green' : 'amber'}>{selectedExam.is_published ? 'Published' : selectedExam.status}</Badge></p></div>
            <div className="sm:col-span-2"><p className="text-xs text-slate-500">Title</p><p className="mt-1 font-semibold">{selectedExam.title}</p></div>
            <div><p className="text-xs text-slate-500">Duration</p><p className="mt-1">{selectedExam.duration_minutes} minutes</p></div>
            <div><p className="text-xs text-slate-500">Questions</p><p className="mt-1">{selectedExam.total_questions}</p></div>
            <div><p className="text-xs text-slate-500">Total Marks</p><p className="mt-1">{selectedExam.total_marks}</p></div>
            <div><p className="text-xs text-slate-500">Passing Marks</p><p className="mt-1">{selectedExam.passing_marks}</p></div>
            <div className="sm:col-span-2"><p className="text-xs text-slate-500">Window</p><p className="mt-1">{formatScheduleDateTime(selectedExam.start_window)} – {formatScheduleDateTime(selectedExam.end_window)}</p></div>
          </div>
        )}
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingExamId ? 'Edit Examination' : 'Create Examination'}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Campus Drive *</label>
              <select
                required
                disabled={Boolean(editingExamId)}
                value={form.drive_id}
                onChange={(e) => setForm({ ...form, drive_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Select Drive --</option>
                {drives.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Exam Code *</label>
              <input
                required
                disabled={Boolean(editingExamId)}
                value={form.exam_code}
                onChange={(e) => setForm({ ...form, exam_code: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Exam Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">Duration (min)</label>
              <input
                type="number"
                min="1"
                required
                value={form.duration_minutes}
                onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Questions</label>
              <input
                type="number"
                required
                value={form.total_questions}
                disabled={scoreFieldsLocked}
                onChange={(e) => setForm({ ...form, total_questions: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Total Marks</label>
              <input
                type="number"
                required
                value={form.total_marks}
                disabled={scoreFieldsLocked}
                onChange={(e) => setForm({ ...form, total_marks: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {scoreFieldsLocked && (
              <p className="text-xs text-amber-700">
                Question count and total marks are locked while an answer key is attached. Create a new exam to change its scoring structure.
              </p>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold">Passing Marks</label>
              <input
                type="number"
                required
                value={form.passing_marks}
                onChange={(e) => setForm({ ...form, passing_marks: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Exam Date & Start Time (IST) *</label>
              <input
                type="datetime-local"
                required
                value={form.start_window}
                onChange={(e) => setForm({ ...form, start_window: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 flex items-center gap-1 text-xs text-diaspark-700">
                <CalendarDays className="h-3.5 w-3.5" />
                {weekdayFor(form.start_window)}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Window Closes (IST) *</label>
              <input
                type="datetime-local"
                required
                value={form.end_window}
                min={form.start_window}
                onChange={(e) => setForm({ ...form, end_window: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 flex items-center gap-1 text-xs text-diaspark-700">
                <CalendarDays className="h-3.5 w-3.5" />
                {weekdayFor(form.end_window)}
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="exam-paper" className="mb-1 block text-xs font-semibold">
              Examination Paper (optional)
            </label>
            <label
              htmlFor="exam-paper"
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 hover:border-diaspark-400"
            >
              <FileUp className="h-5 w-5 shrink-0 text-diaspark-700" />
              <span className="min-w-0 flex-1 truncate text-sm text-slate-700">
                {paperFile?.name || 'Choose a PDF, image, DOCX, XLSX, or XLS file (maximum 20 MB)'}
              </span>
              <input
                id="exam-paper"
                type="file"
                accept=".pdf,.docx,.xlsx,.xls,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,image/png,image/jpeg"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file && file.size > 20 * 1024 * 1024) {
                    setError('Examination paper must be 20 MB or smaller.');
                    e.target.value = '';
                    setPaperFile(null);
                    return;
                  }
                  setError('');
                  setPaperFile(file);
                }}
              />
            </label>
            <p className="mt-1 text-xs text-slate-500">
              Excel workbooks must contain Sheet1 with questions/options and Sheet2 with the answer key. PDF and image papers are shown in the student exam.
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold">Random Question Distribution Rules</label>
              <Button type="button" variant="secondary" size="sm" onClick={addRule}>
                <Plus className="h-3.5 w-3.5" /> Add Category Rule
              </Button>
            </div>
            <div className="space-y-2">
              {form.question_rules.map((r, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={r.category_id}
                    onChange={(e) => {
                      const next = [...form.question_rules];
                      next[idx].category_id = e.target.value;
                      setForm({ ...form, question_rules: next });
                    }}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={r.difficulty}
                    onChange={(e) => {
                      const next = [...form.question_rules];
                      next[idx].difficulty = e.target.value;
                      setForm({ ...form, question_rules: next });
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Any Difficulty</option>
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={r.question_count}
                    onChange={(e) => {
                      const next = [...form.question_rules];
                      next[idx].question_count = e.target.value;
                      setForm({ ...form, question_rules: next });
                    }}
                    className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        question_rules: form.question_rules.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingExamId
                ? 'Save Changes'
                : createdExamId
                ? 'Retry Uploads'
                : 'Create Exam'}
            </Button>
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </form>
      </Modal>

      <Modal
        open={Boolean(assignExam)}
        onClose={() => setAssignExam(null)}
        title={`Assign Students to ${assignExam?.title || ''}`}
      >
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {students.map((s) => (
            <label key={s.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs">
              <span>
                <strong>{s.full_name}</strong> ({s.student_code}) — {s.college_name}
              </span>
              <input
                type="checkbox"
                checked={selectedStudents.includes(s.id)}
                onChange={(e) =>
                  setSelectedStudents((prev) =>
                    e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                  )
                }
              />
            </label>
          ))}
        </div>
        {assignError && <p role="alert" className="mt-3 text-sm text-red-700">{assignError}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAssignExam(null)}>
            Cancel
          </Button>
          <Button onClick={handleAssign}>Assign ({selectedStudents.length})</Button>
        </div>
      </Modal>

      <Modal open={Boolean(rosterExam)} onClose={() => setRosterExam(null)} title={`Assigned Candidates — ${rosterExam?.title || ''}`} maxWidth="max-w-4xl">
        <div className="mb-3 flex flex-wrap gap-2">
          <input value={rosterSearch} onChange={(event) => setRosterSearch(event.target.value)} placeholder="Search name, student code, email..." className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={rosterStatus} onChange={(event) => setRosterStatus(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter candidate status">
            <option value="">All Candidate Statuses</option>
            {[...new Set(roster.map((candidate) => (candidate.result?.pass_fail_status || candidate.attempt_status || candidate.assignment_status || 'ASSIGNED').toUpperCase()))].sort().map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
          </select>
          <Button variant="secondary" onClick={exportRoster} disabled={!visibleRoster.length}><Download className="h-4 w-4" /> Export Roster</Button>
        </div>
        {rosterLoading ? <p role="status" className="py-6 text-center text-sm text-slate-600">Loading assigned candidates and attempt results…</p>
          : rosterError ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{rosterError}</p>
            : <div className="max-h-[55vh] overflow-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600"><tr><th className="p-3">Candidate</th><th className="p-3">Email</th><th className="p-3">Assignment</th><th className="p-3">Attempt</th><th className="p-3">Result</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRoster.map((candidate) => <tr key={candidate.student_id}><td className="p-3"><strong>{candidate.full_name}</strong><div className="text-slate-500">{candidate.student_code}</div></td><td className="p-3">{candidate.email}</td><td className="p-3">{candidate.assignment_status || 'ASSIGNED'}</td><td className="p-3">{candidate.attempt_status || 'Not started'}</td><td className="p-3">{candidate.result ? `${candidate.result.pass_fail_status} · ${candidate.result.obtained_marks}/${candidate.result.total_marks} (${candidate.result.percentage}%)` : '—'}</td></tr>)}
                  {visibleRoster.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-500">{roster.length ? 'No assigned candidates match these filters.' : 'No candidates are assigned to this examination.'}</td></tr>}
                </tbody>
              </table>
            </div>}
      </Modal>
    </div>
  );
}

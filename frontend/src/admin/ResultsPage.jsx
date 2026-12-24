import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Download, Eye, Search, Edit3, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { adminResultsApi } from '../services/endpoints';
import { Badge, Button, Card, Modal, PageHeader, Spinner, StatCard } from '../components/UI';
import { formatDurationSeconds } from '../utils/formatters';
import { downloadCsv } from '../utils/dataTable';

export default function ResultsPage() {
  const [results, setResults] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [reviewData, setReviewData] = useState(null);
  const [overrideMarks, setOverrideMarks] = useState('');
  const [hrRemarks, setHrRemarks] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [proctoringStatus, setProctoringStatus] = useState('CLEAR');
  const [savingReview, setSavingReview] = useState(false);
  const [sortBy, setSortBy] = useState('score-desc');
  const [proctorFilter, setProctorFilter] = useState('');
  const [violationFilter, setViolationFilter] = useState('');
  const [reviewFilter, setReviewFilter] = useState('');
  const [overrideFilter, setOverrideFilter] = useState('');
  const [minPercentage, setMinPercentage] = useState('');
  const [maxPercentage, setMaxPercentage] = useState('');
  const [questionSearch, setQuestionSearch] = useState('');
  const [reviewAttempt, setReviewAttempt] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSaveError, setReviewSaveError] = useState('');

  const load = () => {
    setLoading(true);
    setLoadError('');
    adminResultsApi
      .list({
        search: search || undefined,
        pass_fail_status: statusFilter || undefined,
      })
      .then((res) => setResults(res.data || []))
      .catch((err) => {
        setResults([]);
        setLoadError(err.response?.data?.detail || 'Could not load examination results. Please try again.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const openAnswerReview = async (row) => {
    setReviewAttempt(row);
    setQuestionSearch('');
    setReviewLoading(true);
    setReviewError('');
    setReviewSaveError('');
    setReviewData(null);
    try {
      const res = await adminResultsApi.answers(row.attempt_id);
      setReviewData(res.data);
      setOverrideMarks(String(row.obtained_marks));
      setHrRemarks(row.hr_remarks || '');
      setProctoringStatus(row.proctoring_review_status || 'PENDING');
      setOverrideReason('');
    } catch (err) {
      setReviewError(err.response?.data?.detail || 'Could not load question-wise answers. Retry the review.');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleSaveOverride = async (e) => {
    e.preventDefault();
    if (!reviewData) return;
    setSavingReview(true);
    setReviewSaveError('');
    try {
      await adminResultsApi.manualReview(reviewData.attempt_id, {
        obtained_marks: Number(overrideMarks),
        hr_remarks: hrRemarks,
        override_reason: overrideReason,
        proctoring_review_status: proctoringStatus,
      });
      setReviewData(null);
      setReviewAttempt(null);
      load();
    } catch (err) {
      setReviewSaveError(err.response?.data?.detail || 'Failed to save manual review. Your edits are still available.');
    } finally {
      setSavingReview(false);
    }
  };

  const sortedResults = useMemo(() => {
    const min = minPercentage === '' ? -Infinity : Number(minPercentage);
    const max = maxPercentage === '' ? Infinity : Number(maxPercentage);
    const filtered = results.filter((row) => {
      if (proctorFilter && row.proctoring_review_status !== proctorFilter) return false;
      if (violationFilter === 'WITH_VIOLATIONS' && Number(row.violation_count) <= 0) return false;
      if (violationFilter === 'NO_VIOLATIONS' && Number(row.violation_count) > 0) return false;
      if (reviewFilter === 'NEEDS_REVIEW' && row.proctoring_review_status !== 'PENDING' && Number(row.violation_count) <= 0) return false;
      if (reviewFilter === 'PENDING' && row.proctoring_review_status !== 'PENDING') return false;
      if (overrideFilter === 'OVERRIDDEN' && !row.is_manually_overridden) return false;
      if (overrideFilter === 'NOT_OVERRIDDEN' && row.is_manually_overridden) return false;
      if (Number(row.percentage) < min || Number(row.percentage) > max) return false;
      return true;
    });
    return filtered.sort((a, b) => {
      if (sortBy === 'score-asc') return Number(a.percentage) - Number(b.percentage);
      if (sortBy === 'name') return String(a.student_name).localeCompare(String(b.student_name));
      return Number(b.percentage) - Number(a.percentage);
    });
  }, [results, sortBy, proctorFilter, violationFilter, reviewFilter, overrideFilter, minPercentage, maxPercentage]);

  const currentReviewIndex = sortedResults.findIndex((row) => row.attempt_id === reviewAttempt?.attempt_id);
  const reviewQuestions = useMemo(() => {
    const query = questionSearch.trim().toLowerCase();
    return (reviewData?.questions || []).filter((question) => !query
      || `${question.question_text} ${question.category_name} ${question.selected_option_text || ''} ${question.correct_option_text || ''}`.toLowerCase().includes(query));
  }, [reviewData, questionSearch]);
  const previewMarks = Number(overrideMarks);
  const reviewMarksValid = Boolean(reviewAttempt)
    && overrideMarks.trim() !== ''
    && Number.isFinite(previewMarks)
    && previewMarks >= 0
    && previewMarks <= Number(reviewAttempt.total_marks);
  const previewPercentage = reviewMarksValid && Number(reviewAttempt.total_marks) > 0
    ? ((previewMarks / Number(reviewAttempt.total_marks)) * 100).toFixed(2)
    : null;
  const previewStatus = reviewMarksValid
    && Number.isFinite(Number(reviewAttempt.passing_marks))
    ? previewMarks >= Number(reviewAttempt.passing_marks) ? 'PASS' : 'FAIL'
    : '';

  const exportResults = () => {
    downloadCsv('examination-results.csv', sortedResults.map((row) => ({
      Candidate_ID: row.student_code,
      Candidate: row.student_name,
      College: row.college_name,
      Branch: row.branch,
      Examination: row.exam_title,
      Obtained_Marks: row.obtained_marks,
      Total_Marks: row.total_marks,
      Percentage: row.percentage,
      Result: row.pass_fail_status,
      Violations: row.violation_count,
      Proctoring_Status: row.proctoring_review_status,
    })));
  };

  return (
    <div>
      <PageHeader
        title="Examination Results & Question-wise Review"
        subtitle="Confidential HR evaluation view. Inspect every candidate response, compare with answer keys, and record audited mark overrides."
        actions={
          <Button variant="secondary" onClick={exportResults} disabled={sortedResults.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Candidates" value={results.length} hint={`${sortedResults.length} shown after filters`} />
        <StatCard label="Passed" value={sortedResults.filter((row) => row.pass_fail_status === 'PASS').length} hint="Pass status" tone="emerald" />
        <StatCard label="Failed" value={sortedResults.filter((row) => row.pass_fail_status === 'FAIL').length} hint="Fail status" tone="red" />
        <StatCard label="With Violations" value={sortedResults.filter((row) => row.violation_count > 0).length} hint="Requires review" tone="amber" />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search student name, ID, or exam..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Status</option>
            <option value="PASS">Passed</option>
            <option value="FAIL">Failed</option>
          </select>
          <select value={proctorFilter} onChange={(e) => setProctorFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter by proctoring review">
            <option value="">All proctoring states</option>
            <option value="PENDING">Proctoring pending</option>
            <option value="CLEAR">Proctoring clear</option>
            <option value="FLAGGED">Proctoring flagged</option>
            <option value="DISQUALIFIED">Disqualified</option>
          </select>
          <select value={violationFilter} onChange={(e) => setViolationFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter by violations">
            <option value="">All violation counts</option>
            <option value="WITH_VIOLATIONS">Has violations</option>
            <option value="NO_VIOLATIONS">No violations</option>
          </select>
          <select value={reviewFilter} onChange={(e) => setReviewFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter review queue">
            <option value="">All review states</option>
            <option value="NEEDS_REVIEW">Needs review (pending or violations)</option>
            <option value="PENDING">Proctoring review pending</option>
          </select>
          <select value={overrideFilter} onChange={(e) => setOverrideFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" aria-label="Filter manual overrides">
            <option value="">All mark decisions</option>
            <option value="OVERRIDDEN">Manually overridden</option>
            <option value="NOT_OVERRIDDEN">Original marks</option>
          </select>
          <div className="flex items-center gap-1">
            <input aria-label="Minimum percentage" type="number" min="0" max="100" placeholder="Min %" value={minPercentage} onChange={(e) => setMinPercentage(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
            <span className="text-slate-400">–</span>
            <input aria-label="Maximum percentage" type="number" min="0" max="100" placeholder="Max %" value={maxPercentage} onChange={(e) => setMaxPercentage(e.target.value)} className="w-20 rounded-lg border border-slate-300 px-2 py-2 text-sm" />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="score-desc">Score: High to Low</option>
            <option value="score-asc">Score: Low to High</option>
            <option value="name">Candidate Name</option>
          </select>
          <Button variant="secondary" onClick={load}>
            Search
          </Button>
          <Button variant="outline" onClick={() => {
            setSearch('');
            setStatusFilter('');
            setProctorFilter('');
            setViolationFilter('');
            setReviewFilter('');
            setOverrideFilter('');
            setMinPercentage('');
            setMaxPercentage('');
            setSortBy('score-desc');
            setLoading(true);
            setLoadError('');
            adminResultsApi.list().then((res) => setResults(res.data || [])).catch((err) => setLoadError(err.response?.data?.detail || 'Could not clear filters by reloading results.')).finally(() => setLoading(false));
          }}>
            <RotateCcw className="h-3.5 w-3.5" /> Clear filters
          </Button>
        </div>

        {loadError ? (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
          </p>
        ) : loading ? (
          <Spinner label="Loading evaluation results..." />
        ) : results.length === 0 ? (
          <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
            No examination results match these filters. Results appear after candidates submit an exam.
          </p>
        ) : sortedResults.length === 0 ? (
          <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No loaded results match the selected local filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-diaspark-50/70 text-xs font-semibold uppercase text-diaspark-900">
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">College / Branch</th>
                  <th className="px-4 py-3">Examination</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">%</th>
                  <th className="px-4 py-3">Result</th>
                  <th className="px-4 py-3">Violations</th>
                  <th className="px-4 py-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedResults.map((r) => (
                  <tr key={r.attempt_id} className="hover:bg-diaspark-50/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.student_name}</div>
                      <div className="text-xs text-slate-500">{r.student_code}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{r.college_name}</div>
                      <div className="text-slate-400">{r.branch}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">{r.exam_title}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {r.obtained_marks} / {r.total_marks}
                    </td>
                    <td className="px-4 py-3 font-semibold text-diaspark-800">{r.percentage}%</td>
                    <td className="px-4 py-3">
                      <Badge tone={r.pass_fail_status === 'PASS' ? 'green' : 'red'}>
                        {r.pass_fail_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Badge tone={r.violation_count > 0 ? 'amber' : 'slate'}>
                        {r.violation_count} • {r.proctoring_review_status}{r.is_manually_overridden ? ' • Edited' : ''}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="secondary" size="sm" onClick={() => openAnswerReview(r)}>
                        <Eye className="h-3.5 w-3.5" />
                        Answer Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(reviewAttempt)}
        onClose={() => { setReviewData(null); setReviewAttempt(null); setReviewError(''); }}
        title={`Answer Review — ${reviewData?.student_name || reviewAttempt?.student_name || ''} (${reviewData?.exam_title || reviewAttempt?.exam_title || ''})`}
        maxWidth="max-w-4xl"
      >
        {reviewLoading ? <Spinner label="Loading answer review..." /> : reviewError ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{reviewError}</p>
            <Button className="mt-3" size="sm" variant="outline" onClick={() => openAnswerReview(reviewAttempt)}>Retry answer review</Button>
          </div>
        ) : reviewData && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">Candidate {currentReviewIndex + 1} of {sortedResults.length} in the current result set</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={currentReviewIndex <= 0} onClick={() => openAnswerReview(sortedResults[currentReviewIndex - 1])}><ChevronLeft className="h-3.5 w-3.5" /> Previous</Button>
                <Button size="sm" variant="outline" disabled={currentReviewIndex < 0 || currentReviewIndex >= sortedResults.length - 1} onClick={() => openAnswerReview(sortedResults[currentReviewIndex + 1])}>Next <ChevronRight className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-diaspark-50 p-4 text-xs">
              <div>
                <span className="text-slate-500">Correct / Wrong</span>
                <p className="font-bold text-slate-900">
                  {reviewData.correct_answers} / {reviewData.incorrect_answers}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Unanswered</span>
                <p className="font-bold text-slate-900">{reviewData.unanswered_questions}</p>
              </div>
              <div>
                <span className="text-slate-500">Negative Marks</span>
                <p className="font-bold text-red-600">-{reviewData.negative_marks}</p>
              </div>
              <div>
                <span className="text-slate-500">Time Taken</span>
                <p className="font-bold text-slate-900">
                  {formatDurationSeconds(reviewData.time_taken_seconds)}
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Search questions and answers</label>
              <input value={questionSearch} onChange={(e) => setQuestionSearch(e.target.value)} placeholder="Question, category, candidate answer, or answer key…" className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
              {reviewQuestions.map((q) => (
                <div key={q.attempt_question_id} className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-bold text-diaspark-800">
                      Q{(reviewData.questions.findIndex((question) => question.attempt_question_id === q.attempt_question_id)) + 1}. {q.category_name}
                    </span>
                    <Badge
                      tone={
                        q.is_unanswered ? 'slate' : q.is_correct ? 'green' : 'red'
                      }
                    >
                      {q.is_unanswered
                        ? 'Unanswered (0)'
                        : q.is_correct
                        ? `Correct (+${q.marks_awarded})`
                        : `Incorrect (${q.marks_awarded})`}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mb-2">{q.question_text}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="font-semibold text-slate-500">Student Selected: </span>
                      <span className="text-slate-900">
                        {q.selected_option_text || 'Not Answered'}
                      </span>
                    </div>
                    <div className="rounded-lg bg-diaspark-50 p-2 border border-diaspark-200">
                      <span className="font-semibold text-diaspark-800">Correct Answer: </span>
                      <span className="text-diaspark-950 font-medium">{q.correct_option_text}</span>
                    </div>
                  </div>
                </div>
              ))}
              {reviewQuestions.length === 0 && <p className="rounded-lg bg-slate-50 p-4 text-center text-xs text-slate-500">No questions match this search.</p>}
            </div>

            <form onSubmit={handleSaveOverride} className="rounded-xl border border-diaspark-200 bg-diaspark-50/40 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-diaspark-900">
                <Edit3 className="h-4 w-4" />
                HR Manual Review & Audited Mark Override
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Obtained Marks</label>
                  <input
                    type="number"
                    min="0"
                    max={reviewAttempt?.total_marks}
                    step="0.25"
                    required
                    value={overrideMarks}
                    onChange={(e) => setOverrideMarks(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                {reviewAttempt && (
                  <div className="rounded-lg bg-white p-3 text-xs">
                    <p className="font-semibold text-slate-700">Projected outcome</p>
                    {reviewMarksValid ? (
                      <p className="mt-1 text-slate-600">{previewMarks} / {reviewAttempt.total_marks} marks • {previewPercentage}%{previewStatus ? <> • <span className={`font-bold ${previewStatus === 'PASS' ? 'text-emerald-700' : 'text-red-700'}`}>{previewStatus} (pass mark: {reviewAttempt.passing_marks})</span></> : ' • Final result status is recalculated by the server on save.'}</p>
                    ) : <p className="mt-1 text-red-700">Enter marks from 0 to {reviewAttempt.total_marks} to preview the outcome.</p>}
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-semibold">Proctoring Review</label>
                  <select
                    value={proctoringStatus}
                    onChange={(e) => setProctoringStatus(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="CLEAR">Clear</option>
                    <option value="FLAGGED">Flagged</option>
                    <option value="DISQUALIFIED">Disqualified</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Override Reason *</label>
                  <input
                    required
                    placeholder="Mandatory audit reason"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">HR Remarks</label>
                <textarea
                  rows={2}
                  value={hrRemarks}
                  onChange={(e) => setHrRemarks(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" loading={savingReview} disabled={!reviewMarksValid || !overrideReason.trim()}>
                  Save Audited Evaluation
                </Button>
              </div>
              {reviewSaveError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{reviewSaveError}</p>}
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}

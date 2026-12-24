import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Copy, Download, Eye, Plus, RefreshCw, Search, UserCheck } from 'lucide-react';
import { drivesApi, interviewsApi, studentsApi } from '../services/endpoints';
import { Badge, Button, Card, Modal, PageHeader, Spinner, StatCard } from '../components/UI';
import { formatDateTime } from '../utils/formatters';
import { downloadCsv } from '../utils/dataTable';

export default function InterviewManagementPage() {
  const [rounds, setRounds] = useState([]);
  const [drives, setDrives] = useState([]);
  const [students, setStudents] = useState([]);
  const [interviewers, setInterviewers] = useState([]);
  const [evalResults, setEvalResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('');
  const [sortNewest, setSortNewest] = useState(true);
  const [selectedEvaluation, setSelectedEvaluation] = useState(null);
  const [error, setError] = useState('');
  const [roundSearch, setRoundSearch] = useState('');
  const [roundTypeFilter, setRoundTypeFilter] = useState('');
  const [roundDriveFilter, setRoundDriveFilter] = useState('');
  const [roundFilter, setRoundFilter] = useState('');
  const [interviewerFilter, setInterviewerFilter] = useState('');
  const [minimumOverall, setMinimumOverall] = useState('');
  const [sortBy, setSortBy] = useState('submitted');
  const [candidateSearch, setCandidateSearch] = useState('');
  const [copied, setCopied] = useState('');

  const [roundModal, setRoundModal] = useState(false);
  const [roundForm, setRoundForm] = useState({
    drive_id: '',
    round_name: '',
    round_order: 1,
    interview_type: 'TECHNICAL',
    description: '',
  });

  const [scheduleModalRound, setScheduleModalRound] = useState(null);
  const [schedForm, setSchedForm] = useState({
    student_ids: [],
    scheduled_start: '2026-12-29T10:00',
    scheduled_end: '2026-12-29T10:45',
    mode: 'IN_PERSON',
    meeting_link_or_room: 'Diaspark Conference Room A',
    student_instructions: 'Carry a copy of your resume and college ID.',
    is_published_to_student: true,
    interviewer_id: '',
  });

  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([
      interviewsApi.listRounds(),
      drivesApi.list(),
      studentsApi.list(),
      interviewsApi.listInterviewers(),
      interviewsApi.adminResults(),
    ])
      .then(([rRes, dRes, sRes, iRes, eRes]) => {
        setRounds(rRes.data || []);
        setDrives(dRes.data || []);
        setStudents(sRes.data || []);
        setInterviewers(iRes.data || []);
        setEvalResults(eRes.data || []);
      })
      .catch((err) => {
        setError(err.response?.data?.detail || 'Could not load interview data. Please try again.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateRound = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await interviewsApi.createRound({
        ...roundForm,
        round_order: Number(roundForm.round_order),
      });
      setRoundModal(false);
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not create the interview round.');
    }
  };

  const handleSchedule = async (e) => {
    e.preventDefault();
    setError('');
    if (!scheduleModalRound || schedForm.student_ids.length === 0) {
      setError('Select at least one candidate before saving the schedule.');
      return;
    }
    if (new Date(schedForm.scheduled_end) <= new Date(schedForm.scheduled_start)) {
      setError('Scheduled end time must be later than the start time.');
      return;
    }
    try {
      const res = await interviewsApi.assignStudents(scheduleModalRound.id, {
        student_ids: schedForm.student_ids,
        scheduled_start: schedForm.scheduled_start,
        scheduled_end: schedForm.scheduled_end,
        mode: schedForm.mode,
        meeting_link_or_room: schedForm.meeting_link_or_room,
        student_instructions: schedForm.student_instructions,
        is_published_to_student: schedForm.is_published_to_student,
      });
      if (schedForm.interviewer_id && res.data?.schedule_ids?.length) {
        for (const sid of res.data.schedule_ids) {
          await interviewsApi.assignInterviewer(sid, {
            interviewer_id: schedForm.interviewer_id,
          });
        }
      }
      setScheduleModalRound(null);
      load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not save the interview schedule.');
    }
  };

  const filteredResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    return evalResults
      .filter((evaluation) => {
        const matchesSearch = !query || `${evaluation.student_name} ${evaluation.student_code} ${evaluation.round_name} ${evaluation.interviewer_name}`.toLowerCase().includes(query);
        const matchesDecision = !decisionFilter || evaluation.decision === decisionFilter;
        const matchesRound = !roundFilter || evaluation.round_name === roundFilter;
        const matchesInterviewer = !interviewerFilter || evaluation.interviewer_name === interviewerFilter;
        const matchesOverall = minimumOverall === '' || Number(evaluation.overall_score) >= Number(minimumOverall);
        return matchesSearch && matchesDecision && matchesRound && matchesInterviewer && matchesOverall;
      })
      .sort((a, b) => {
        if (sortBy === 'overall') return Number(b.overall_score) - Number(a.overall_score);
        if (sortBy === 'candidate') return `${a.student_name}`.localeCompare(`${b.student_name}`);
        const diff = new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime();
        return sortNewest ? -diff : diff;
      });
  }, [evalResults, search, decisionFilter, sortNewest, roundFilter, interviewerFilter, minimumOverall, sortBy]);

  const filteredRounds = useMemo(() => {
    const query = roundSearch.trim().toLowerCase();
    return rounds.filter((round) =>
      (!query || `${round.round_name} ${round.drive_title} ${round.description || ''}`.toLowerCase().includes(query))
      && (!roundTypeFilter || round.interview_type === roundTypeFilter)
      && (!roundDriveFilter || String(round.drive_id) === String(roundDriveFilter))
    );
  }, [rounds, roundSearch, roundTypeFilter, roundDriveFilter]);

  const roundNames = [...new Set(evalResults.map((item) => item.round_name).filter(Boolean))].sort();
  const evaluationInterviewers = [...new Set(evalResults.map((item) => item.interviewer_name).filter(Boolean))].sort();
  const roundTypes = [...new Set(rounds.map((round) => round.interview_type).filter(Boolean))].sort();

  const exportEvaluations = () => {
    downloadCsv('interview-evaluations.csv', filteredResults.map((evaluation) => ({
      Candidate_ID: evaluation.student_code,
      Candidate: evaluation.student_name,
      Round: evaluation.round_name,
      Interviewer: evaluation.interviewer_name,
      Technical: evaluation.technical_score,
      Communication: evaluation.communication_score,
      Problem_Solving: evaluation.problem_solving_score,
      Overall: evaluation.overall_score,
      Decision: evaluation.decision,
      Submitted_At: evaluation.submitted_at,
    })));
  };

  const copyEvaluationSummary = async (evaluation) => {
    const summary = [
      evaluation.student_name,
      evaluation.student_code,
      `${evaluation.round_name} — ${evaluation.decision}`,
      `Overall: ${evaluation.overall_score}`,
      `Submitted: ${formatDateTime(evaluation.submitted_at)}`,
    ].join(' | ');
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(String(evaluation.evaluation_id));
      window.setTimeout(() => setCopied(''), 1600);
    } catch {
      setError('Could not copy the evaluation summary. Clipboard access is unavailable.');
    }
  };

  if (loading) return <Spinner label="Loading interview management..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview Management"
        subtitle="Create Technical, HR, Managerial, and Final rounds, schedule candidates, assign interviewers, and review confidential decisions."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button variant="secondary" onClick={exportEvaluations} disabled={filteredResults.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={() => setRoundModal(true)}>
              <Plus className="h-4 w-4" />
              Create Interview Round
            </Button>
          </div>
        }
      />

      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="ml-3 font-bold" aria-label="Dismiss error">×</button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Interview Rounds" value={rounds.length} hint="Configured rounds" />
        <StatCard label="Evaluations" value={evalResults.length} hint="Submitted feedback" tone="emerald" />
        <StatCard label="Selected" value={evalResults.filter((item) => item.decision === 'SELECTED').length} hint="Recommended candidates" tone="green" />
        <StatCard label="Filtered" value={filteredResults.length} hint="Matching current view" tone="slate" />
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_140px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search candidate, round or interviewer..." className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
        </div>
        <select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">All decisions</option>
          <option value="SELECTED">Selected</option>
          <option value="REJECTED">Rejected</option>
          <option value="HOLD">Hold</option>
        </select>
        <Button variant="outline" onClick={() => setSortNewest((value) => !value)}>Sort {sortNewest ? 'Newest' : 'Oldest'}</Button>
      </div>

      <Card title="Evaluation Filters" subtitle="Narrow submitted results without changing the source data">
        <div className="grid gap-3 md:grid-cols-4">
          <select value={roundFilter} onChange={(e) => setRoundFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All rounds</option>
            {roundNames.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <select value={interviewerFilter} onChange={(e) => setInterviewerFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All interviewers</option>
            {evaluationInterviewers.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <input type="number" min="0" max="100" value={minimumOverall} onChange={(e) => setMinimumOverall(e.target.value)} placeholder="Minimum overall score" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="submitted">Submitted date</option>
            <option value="overall">Highest overall</option>
            <option value="candidate">Candidate name</option>
          </select>
        </div>
      </Card>

      <Card title="Interview Rounds" subtitle="Search and filter configured rounds">
        <div className="mb-4 grid gap-3 md:grid-cols-[1fr_180px_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={roundSearch} onChange={(e) => setRoundSearch(e.target.value)} placeholder="Search round, drive or description..." className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
          </div>
          <select value={roundTypeFilter} onChange={(e) => setRoundTypeFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All types</option>
            {roundTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
          <select value={roundDriveFilter} onChange={(e) => setRoundDriveFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All campus drives</option>
            {drives.map((drive) => <option key={drive.id} value={drive.id}>{drive.title}</option>)}
          </select>
        </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filteredRounds.map((r) => (
          <Card key={r.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge tone="green">{r.interview_type}</Badge>
                <h3 className="mt-2 text-base font-bold text-slate-900">{r.round_name}</h3>
                <p className="text-xs text-slate-500">
                  Order #{r.round_order} • {r.drive_title}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setScheduleModalRound(r);
                  setSchedForm((p) => ({ ...p, student_ids: [] }));
                }}
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Schedule Candidates
              </Button>
            </div>
            {r.description && <p className="mt-3 text-xs text-slate-600">{r.description}</p>}
            {(() => {
              const roundEvaluations = evalResults.filter((evaluation) => evaluation.round_name === r.round_name);
              return (
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <Badge tone="slate">{roundEvaluations.length} evaluations</Badge>
                  <Badge tone="green">{roundEvaluations.filter((item) => item.decision === 'SELECTED').length} selected</Badge>
                  {roundEvaluations.length > 0 && (
                    <Badge tone="amber">
                      Avg {((roundEvaluations.reduce((sum, item) => sum + Number(item.overall_score), 0)) / roundEvaluations.length).toFixed(1)}
                    </Badge>
                  )}
                </div>
              );
            })()}
          </Card>
        ))}
        {filteredRounds.length === 0 && (
          <p className="col-span-2 text-sm text-slate-500">No interview rounds match the selected filters.</p>
        )}
      </div>
      </Card>

      <Card
        title="Confidential Interview Evaluations & Decisions"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearch('');
              setDecisionFilter('');
              setRoundFilter('');
              setInterviewerFilter('');
              setMinimumOverall('');
              setSortBy('submitted');
            }}
          >
            Reset Filters
          </Button>
        }
      >
        {evalResults.length === 0 ? (
          <p className="text-sm text-slate-500">No interview evaluations recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-diaspark-50/70 text-xs font-semibold uppercase text-diaspark-900">
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Round</th>
                  <th className="px-4 py-3">Interviewer</th>
                  <th className="px-4 py-3">Scores (T / C / PS)</th>
                  <th className="px-4 py-3">Overall</th>
                  <th className="px-4 py-3">Decision</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredResults.map((ev) => (
                  <tr key={ev.evaluation_id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{ev.student_name}</div>
                      <div className="text-xs text-slate-500">{ev.student_code}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{ev.round_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3.5 w-3.5 text-diaspark-700" />
                        {ev.interviewer_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {ev.technical_score} / {ev.communication_score} / {ev.problem_solving_score}
                    </td>
                    <td className="px-4 py-3 font-bold text-diaspark-800">{ev.overall_score}</td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          ev.decision === 'SELECTED'
                            ? 'green'
                            : ev.decision === 'REJECTED'
                            ? 'red'
                            : 'amber'
                        }
                      >
                        {ev.decision}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(ev.submitted_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="secondary" size="sm" onClick={() => copyEvaluationSummary(ev)}>
                          <Copy className="h-3.5 w-3.5" />
                          {copied === String(ev.evaluation_id) ? 'Copied' : 'Copy'}
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setSelectedEvaluation(ev)}>
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(selectedEvaluation)} onClose={() => setSelectedEvaluation(null)} title="Interview Evaluation Details">
        {selectedEvaluation && (
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div><p className="text-xs text-slate-500">Candidate</p><p className="mt-1 font-semibold">{selectedEvaluation.student_name} ({selectedEvaluation.student_code})</p></div>
            <div><p className="text-xs text-slate-500">Round</p><p className="mt-1 font-semibold">{selectedEvaluation.round_name}</p></div>
            <div><p className="text-xs text-slate-500">Interviewer</p><p className="mt-1">{selectedEvaluation.interviewer_name}</p></div>
            <div><p className="text-xs text-slate-500">Decision</p><p className="mt-1"><Badge tone={selectedEvaluation.decision === 'SELECTED' ? 'green' : selectedEvaluation.decision === 'REJECTED' ? 'red' : 'amber'}>{selectedEvaluation.decision}</Badge></p></div>
            <div><p className="text-xs text-slate-500">Technical / Communication / Problem Solving</p><p className="mt-1 font-semibold">{selectedEvaluation.technical_score} / {selectedEvaluation.communication_score} / {selectedEvaluation.problem_solving_score}</p></div>
            <div><p className="text-xs text-slate-500">Overall</p><p className="mt-1 font-bold text-diaspark-800">{selectedEvaluation.overall_score}</p></div>
            <div className="sm:col-span-2"><p className="text-xs text-slate-500">Submitted</p><p className="mt-1">{formatDateTime(selectedEvaluation.submitted_at)}</p></div>
            {[
              ['Technical', selectedEvaluation.technical_score],
              ['Communication', selectedEvaluation.communication_score],
              ['Problem Solving', selectedEvaluation.problem_solving_score],
            ].map(([label, score]) => (
              <div key={label} className="sm:col-span-2">
                <div className="mb-1 flex justify-between text-xs"><span className="text-slate-500">{label}</span><span className="font-semibold">{score}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-diaspark-600" style={{ width: `${Math.min(100, Math.max(0, Number(score)))}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal open={roundModal} onClose={() => setRoundModal(false)} title="Create Interview Round">
        <form onSubmit={handleCreateRound} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Campus Drive *</label>
            <select
              required
              value={roundForm.drive_id}
              onChange={(e) => setRoundForm({ ...roundForm, drive_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">-- Select Drive --</option>
              {drives.map((d) => (
                <option key={d.id} value={d.id}>{d.title}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Round Name *</label>
              <input
                required
                value={roundForm.round_name}
                onChange={(e) => setRoundForm({ ...roundForm, round_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Interview Type *</label>
              <select
                value={roundForm.interview_type}
                onChange={(e) => setRoundForm({ ...roundForm, interview_type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="TECHNICAL">Technical</option>
                <option value="HR">HR</option>
                <option value="MANAGERIAL">Managerial</option>
                <option value="FINAL">Final</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Round Order</label>
            <input
              type="number"
              min="1"
              value={roundForm.round_order}
              onChange={(e) => setRoundForm({ ...roundForm, round_order: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRoundModal(false)}>Cancel</Button>
            <Button type="submit">Create Round</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(scheduleModalRound)}
        onClose={() => setScheduleModalRound(null)}
        title={`Schedule Candidates — ${scheduleModalRound?.round_name || ''}`}
      >
        <form onSubmit={handleSchedule} className="space-y-4">
          <div className="max-h-40 overflow-y-auto space-y-1.5 rounded-lg border border-slate-200 p-2.5">
            <div className="sticky top-0 mb-2 flex gap-2 bg-white pb-1">
              <input
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                placeholder="Find candidate..."
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const visibleIds = students
                    .filter((student) => `${student.full_name} ${student.student_code}`.toLowerCase().includes(candidateSearch.trim().toLowerCase()))
                    .map((student) => student.id);
                  setSchedForm((p) => ({ ...p, student_ids: [...new Set([...p.student_ids, ...visibleIds])] }));
                }}
              >
                Select All
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSchedForm((p) => ({ ...p, student_ids: [] }))}>Clear</Button>
            </div>
            {students
              .filter((student) => `${student.full_name} ${student.student_code}`.toLowerCase().includes(candidateSearch.trim().toLowerCase()))
              .map((s) => (
                <label key={s.id} className="flex items-center justify-between text-xs">
                  <span>{s.full_name} ({s.student_code})</span>
                  <input
                    type="checkbox"
                    checked={schedForm.student_ids.includes(s.id)}
                    onChange={(e) =>
                      setSchedForm((p) => ({
                        ...p,
                        student_ids: e.target.checked
                          ? [...p.student_ids, s.id]
                          : p.student_ids.filter((id) => id !== s.id),
                      }))
                    }
                  />
                </label>
              ))}
            {students.filter((student) => `${student.full_name} ${student.student_code}`.toLowerCase().includes(candidateSearch.trim().toLowerCase())).length === 0 && (
              <p className="py-2 text-center text-xs text-slate-500">No candidates match this search.</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Start Time *</label>
              <input
                type="datetime-local"
                required
                value={schedForm.scheduled_start}
                onChange={(e) => setSchedForm({ ...schedForm, scheduled_start: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">End Time *</label>
              <input
                type="datetime-local"
                required
                value={schedForm.scheduled_end}
                onChange={(e) => setSchedForm({ ...schedForm, scheduled_end: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Assign Interviewer</label>
              <select
                value={schedForm.interviewer_id}
                onChange={(e) => setSchedForm({ ...schedForm, interviewer_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Optional --</option>
                {interviewers.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.full_name} ({i.designation})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Room / Meeting Link</label>
              <input
                value={schedForm.meeting_link_or_room}
                onChange={(e) => setSchedForm({ ...schedForm, meeting_link_or_room: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={schedForm.is_published_to_student}
              onChange={(e) =>
                setSchedForm({ ...schedForm, is_published_to_student: e.target.checked })
              }
            />
            Publish schedule & instructions to student portal
          </label>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setScheduleModalRound(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Schedule</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

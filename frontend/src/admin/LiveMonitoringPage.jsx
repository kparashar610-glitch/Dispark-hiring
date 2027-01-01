import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Download, Eye, Pause, Play, RefreshCw, Search, Settings, ShieldAlert } from 'lucide-react';
import { securityApi } from '../services/endpoints';
import { useMonitoringWebSocket } from '../hooks/useWebSocket';
import { Badge, Button, Card, Modal, PageHeader, Spinner, StatCard } from '../components/UI';
import { formatDateTime } from '../utils/formatters';
import { downloadCsv } from '../utils/dataTable';

export default function LiveMonitoringPage() {
  const [attempts, setAttempts] = useState([]);
  const [events, setEvents] = useState([]);
  const [restrictions, setRestrictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const { events: liveWsEvents, connected } = useMonitoringWebSocket(true);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [sortNewest, setSortNewest] = useState(true);
  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [attemptSearch, setAttemptSearch] = useState('');
  const [violationFilter, setViolationFilter] = useState('');
  const [pollInterval, setPollInterval] = useState(15000);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionBusy, setActionBusy] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [pauseLiveFeed, setPauseLiveFeed] = useState(false);
  const [soundAlerts, setSoundAlerts] = useState(false);
  const [restrictionSearch, setRestrictionSearch] = useState('');
  const [restrictionStatus, setRestrictionStatus] = useState('');
  const [attemptTimeline, setAttemptTimeline] = useState({ loading: false, error: '', events: [] });
  const [settingsModal, setSettingsModal] = useState({ open: false, examId: null, title: '', loading: false, saving: false, error: '', data: null });

  const load = () => {
    setLoading(true);
    setLoadError('');
    Promise.all([securityApi.liveAttempts(), securityApi.events(), securityApi.restrictions()])
      .then(([aRes, eRes, rRes]) => {
        setAttempts(aRes.data || []);
        setEvents(eRes.data || []);
        setRestrictions(rRes.data || []);
        setLastUpdated(new Date());
      })
      .catch((error) => setLoadError(error?.response?.data?.detail || 'Unable to refresh proctoring data.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!pollInterval || connected) return undefined;
    const timer = setInterval(load, pollInterval);
    return () => clearInterval(timer);
  }, [pollInterval, connected]);

  useEffect(() => {
    if (!soundAlerts || !liveWsEvents.length) return;
    const latest = liveWsEvents[0];
    if (latest?.severity !== 'HIGH' && latest?.severity !== 'CRITICAL') return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = latest.severity === 'CRITICAL' ? 880 : 660;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } catch {
      // Ignore audio autoplay restrictions
    }
  }, [liveWsEvents, soundAlerts]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.key === 'r' || event.key === 'R') {
        load();
      } else if (event.key === 'p' || event.key === 'P') {
        setPauseLiveFeed((v) => !v);
      } else if (event.key === 'Escape') {
        setSelectedAttempt(null);
        setSettingsModal((prev) => ({ ...prev, open: false }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleForceSubmit = async (attemptId) => {
    if (!window.confirm('Force submit and evaluate this student attempt now?')) return;
    setActionBusy(`force-${attemptId}`);
    try {
      await securityApi.forceSubmit(attemptId);
      load();
    } catch (error) {
      setLoadError(error?.response?.data?.detail || 'Unable to force-submit this attempt.');
    } finally {
      setActionBusy('');
    }
  };

  const handleReview = async (attemptId, decision) => {
    const prompt =
      decision === 'DISQUALIFY'
        ? 'Disqualify this candidate and restrict this examination attempt?'
        : 'Restore this candidate’s eligibility to start a new attempt?';
    if (!window.confirm(prompt)) return;
    setActionBusy(`${decision}-${attemptId}`);
    try {
      await securityApi.reviewAttempt(attemptId, {
        decision,
        review_note: decision === 'RESTORE' ? 'Restored after administrator review' : 'Disqualified after administrator review',
      });
      load();
    } catch (error) {
      setLoadError(error?.response?.data?.detail || 'Unable to update candidate eligibility.');
    } finally {
      setActionBusy('');
    }
  };

  const handleExport = async () => {
    const res = await securityApi.exportEvents();
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'exam-security-events.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const allAlerts = useMemo(() => {
    const query = search.trim().toLowerCase();
    const combined = pauseLiveFeed ? events : [...liveWsEvents, ...events];
    return combined
      .filter((event) => {
        const matchesSearch = !query || `${event.student_name || ''} ${event.event_type || ''} ${event.details_json || ''}`.toLowerCase().includes(query);
        const matchesSeverity = !severityFilter || event.severity === severityFilter;
        const matchesType = !eventTypeFilter || event.event_type === eventTypeFilter;
        return matchesSearch && matchesSeverity && matchesType;
      })
      .sort((a, b) => {
        const diff = new Date(a.occurred_at || 0).getTime() - new Date(b.occurred_at || 0).getTime();
        return sortNewest ? -diff : diff;
      });
  }, [liveWsEvents, events, search, severityFilter, eventTypeFilter, sortNewest, pauseLiveFeed]);

  const eventTypes = useMemo(
    () => [...new Set([...liveWsEvents, ...events].map((event) => event.event_type).filter(Boolean))].sort(),
    [liveWsEvents, events]
  );

  const filteredAttempts = useMemo(() => {
    const query = attemptSearch.trim().toLowerCase();
    return attempts.filter((attempt) => {
      const matchesSearch = !query || `${attempt.student_name || ''} ${attempt.student_code || ''} ${attempt.exam_title || ''}`.toLowerCase().includes(query);
      const violations = Number(attempt.violation_count || 0);
      const matchesViolations =
        !violationFilter ||
        (violationFilter === 'NONE' && violations === 0) ||
        (violationFilter === 'LOW' && violations > 0 && violations < 3) ||
        (violationFilter === 'HIGH' && violations >= 3);
      return matchesSearch && matchesViolations;
    });
  }, [attempts, attemptSearch, violationFilter]);

  const filteredRestrictions = useMemo(() => {
    const query = restrictionSearch.trim().toLowerCase();
    return restrictions.filter((restriction) => {
      const matchesSearch = !query || `${restriction.student_name || ''} ${restriction.candidate_id || ''} ${restriction.exam_title || ''} ${restriction.reason || ''}`.toLowerCase().includes(query);
      const matchesStatus =
        !restrictionStatus ||
        (restrictionStatus === 'ACTIVE' && restriction.is_active) ||
        (restrictionStatus === 'REVIEWED' && !restriction.is_active) ||
        (restrictionStatus === 'DISQUALIFIED' && restriction.status === 'DISQUALIFIED');
      return matchesSearch && matchesStatus;
    });
  }, [restrictions, restrictionSearch, restrictionStatus]);

  const exportLiveData = () => {
    downloadCsv('proctoring-monitoring.csv', allAlerts.map((event) => ({
      Candidate: event.student_name || 'Candidate',
      Event: event.event_type,
      Severity: event.severity,
      Review_Status: event.admin_review_status || '',
      Details: event.details_json || '',
      Occurred_At: event.occurred_at || '',
    })));
  };

  const exportRestrictions = () => {
    downloadCsv('candidate-restrictions.csv', filteredRestrictions.map((restriction) => ({
      Candidate: restriction.student_name || '',
      Candidate_ID: restriction.candidate_id || '',
      Exam: restriction.exam_title || '',
      Status: restriction.status || '',
      Active: restriction.is_active ? 'Yes' : 'No',
      Reason: restriction.reason || '',
      Restricted_At: restriction.restricted_at || '',
      Review_Note: restriction.review_note || '',
    })));
  };

  const openAttemptDetails = async (attempt) => {
    setSelectedAttempt(attempt);
    setAttemptTimeline({ loading: true, error: '', events: [] });
    try {
      const res = await securityApi.attemptEvents(attempt.attempt_id);
      setAttemptTimeline({ loading: false, error: '', events: res.data || [] });
    } catch (error) {
      setAttemptTimeline({
        loading: false,
        error: error?.response?.data?.detail || 'Unable to load the security timeline.',
        events: [],
      });
    }
  };

  const openSecuritySettings = async (restriction) => {
    setSettingsModal({ open: true, examId: restriction.exam_id, title: restriction.exam_title, loading: true, saving: false, error: '', data: null });
    try {
      const res = await securityApi.getSettings(restriction.exam_id);
      setSettingsModal((current) => ({ ...current, loading: false, data: res.data || {} }));
    } catch (error) {
      setSettingsModal((current) => ({
        ...current,
        loading: false,
        error: error?.response?.data?.detail || 'Unable to load security settings.',
      }));
    }
  };

  const saveSecuritySettings = async () => {
    if (!settingsModal.data) return;
    setSettingsModal((current) => ({ ...current, saving: true, error: '' }));
    try {
      await securityApi.updateSettings(settingsModal.examId, settingsModal.data);
      setSettingsModal((current) => ({ ...current, open: false, saving: false }));
    } catch (error) {
      setSettingsModal((current) => ({
        ...current,
        saving: false,
        error: error?.response?.data?.detail || 'Unable to save security settings.',
      }));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proctoring Management"
        subtitle="Track active student attempts, tab-switch counts, focus losses, and proctoring signals."
        actions={
          <div className="flex items-center gap-3">
            <Badge tone={connected ? 'green' : 'amber'}>
              {connected ? 'WebSocket Live' : 'Polling Fallback'}
            </Badge>
            <select
              aria-label="Polling interval"
              value={pollInterval}
              onChange={(e) => setPollInterval(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value={15000}>Refresh 15s</option>
              <option value={30000}>Refresh 30s</option>
              <option value={60000}>Refresh 60s</option>
              <option value={0}>Polling off</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => setPauseLiveFeed((value) => !value)}>
              {pauseLiveFeed ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {pauseLiveFeed ? 'Resume Live' : 'Freeze Live'}
            </Button>
            <Button variant="secondary" size="sm" onClick={load}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Export Events
            </Button>
            <Button variant="outline" size="sm" onClick={exportLiveData} disabled={allAlerts.length === 0}>
              <Download className="h-3.5 w-3.5" />
              Export View
            </Button>
          </div>
        }
      />

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
        Browser monitoring is best effort. A web page cannot reliably identify external AI apps or block OS-level
        screenshots and photographs. Face alerts require candidate consent and should be reviewed by an Admin.
      </div>

      {(loadError || lastUpdated) && (
        <div className={`flex items-center justify-between rounded-lg border px-4 py-2 text-xs ${
          loadError ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-200 bg-slate-50 text-slate-500'
        }`}>
          <span>{loadError || `Last refreshed ${formatDateTime(lastUpdated?.toISOString())}`}</span>
          {loadError && <Button variant="outline" size="sm" onClick={load} loading={loading}>Retry</Button>}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active Attempts" value={attempts.length} hint="Currently in progress" icon={Activity} />
        <StatCard label="Restrictions" value={restrictions.filter((item) => item.is_active).length} hint="Active candidate reviews" tone="amber" />
        <StatCard label="Critical Alerts" value={events.filter((event) => event.severity === 'CRITICAL').length} hint="Server-recorded events" tone="red" />
        <StatCard label="Filtered Alerts" value={allAlerts.length} hint="Matching current view" tone="slate" />
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_140px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search candidate or event..." className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
        </div>
        <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">All severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        <Button variant="outline" onClick={() => setSortNewest((value) => !value)}>Sort {sortNewest ? 'Newest' : 'Oldest'}</Button>
      </div>

      <Card title="Ongoing Examination Attempts">
        <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_170px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={attemptSearch}
              onChange={(e) => setAttemptSearch(e.target.value)}
              placeholder="Search active candidate, ID, or exam..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select value={violationFilter} onChange={(e) => setViolationFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">Any violation count</option>
            <option value="NONE">No violations</option>
            <option value="LOW">1–2 violations</option>
            <option value="HIGH">3+ violations</option>
          </select>
        </div>
        {loading && attempts.length === 0 ? (
          <Spinner label="Loading live attempts..." />
        ) : filteredAttempts.length === 0 ? (
          <p className="text-sm text-slate-500">{attempts.length === 0 ? 'No students are currently in an active examination.' : 'No active attempts match the current filters.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-diaspark-50/70 text-xs font-semibold uppercase text-diaspark-900">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Exam</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3">Violations</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAttempts.map((a) => (
                  <tr key={a.attempt_id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{a.student_name}</div>
                      <div className="text-xs text-slate-500">{a.student_code}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">{a.exam_title}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(a.started_at)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={a.violation_count > 0 ? 'red' : 'green'}>
                        {a.violation_count} violations
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" size="sm" onClick={() => openAttemptDetails(a)}>
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Button>
                        <Button variant="danger" size="sm" loading={actionBusy === `force-${a.attempt_id}`} onClick={() => handleForceSubmit(a.attempt_id)}>
                          Force Submit
                        </Button>
                        <Button variant="danger" size="sm" loading={actionBusy === `DISQUALIFY-${a.attempt_id}`} onClick={() => handleReview(a.attempt_id, 'DISQUALIFY')}>
                          Disqualify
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

      <Card title="Candidate Restrictions & Reviews" subtitle="Review flagged attempts, disqualify candidates, or restore eligibility">
        <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_170px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={restrictionSearch} onChange={(e) => setRestrictionSearch(e.target.value)} placeholder="Search candidate, exam, or reason..." className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
          </div>
          <select value={restrictionStatus} onChange={(e) => setRestrictionStatus(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All reviews</option>
            <option value="ACTIVE">Active restrictions</option>
            <option value="REVIEWED">Reviewed</option>
            <option value="DISQUALIFIED">Disqualified</option>
          </select>
          <Button variant="outline" size="sm" onClick={exportRestrictions} disabled={filteredRestrictions.length === 0}>
            <Download className="h-3.5 w-3.5" /> Export Filtered
          </Button>
        </div>
        {filteredRestrictions.length === 0 ? (
          <p className="text-sm text-slate-500">{restrictions.length === 0 ? 'No candidate restrictions have been recorded.' : 'No restrictions match the current filters.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-diaspark-50/70 text-xs font-semibold uppercase text-diaspark-900">
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Examination</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Restricted</th>
                  <th className="px-4 py-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRestrictions.map((restriction) => (
                  <tr key={restriction.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{restriction.student_name}</div>
                      <div className="text-xs text-slate-500">{restriction.candidate_id}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {restriction.exam_code} — {restriction.exam_title}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{restriction.reason}</td>
                    <td className="px-4 py-3">
                      <Badge tone={restriction.status === 'DISQUALIFIED' ? 'red' : 'amber'}>
                        {restriction.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(restriction.restricted_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {restriction.is_active ? (
                        <div className="flex justify-end gap-2">
                          {restriction.status !== 'DISQUALIFIED' && (
                            <Button
                              variant="danger"
                              size="sm"
                                  loading={actionBusy === `DISQUALIFY-${restriction.attempt_id}`}
                              onClick={() => handleReview(restriction.attempt_id, 'DISQUALIFY')}
                            >
                              Disqualify
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                                loading={actionBusy === `RESTORE-${restriction.attempt_id}`}
                            onClick={() => handleReview(restriction.attempt_id, 'RESTORE')}
                          >
                            Restore Eligibility
                          </Button>
                              <Button variant="outline" size="sm" onClick={() => openSecuritySettings(restriction)}>
                                <Settings className="h-3.5 w-3.5" /> Security
                              </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Reviewed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title="Recent Security & Proctoring Alerts"
        subtitle="Recorded browser events and best-effort camera face checks"
        actions={
          <select value={eventTypeFilter} onChange={(e) => setEventTypeFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs">
            <option value="">All event types</option>
            {eventTypes.map((eventType) => <option key={eventType} value={eventType}>{eventType}</option>)}
          </select>
        }
      >
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {allAlerts.slice(0, 30).map((ev, idx) => (
            <div
              key={ev.id || idx}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                {ev.severity === 'CRITICAL' ? (
                  <ShieldAlert className="h-4 w-4 text-red-600" />
                ) : (
                  <Activity className="h-4 w-4 text-amber-600" />
                )}
                <div>
                  <span className="font-bold text-slate-900">{ev.student_name || 'Candidate'}</span>{' '}
                  <span className="text-slate-600">— {ev.event_type}</span>
                  {ev.details_json && (
                    <div className="mt-0.5 max-w-xl truncate text-[10px] text-slate-500">{ev.details_json}</div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={ev.severity === 'CRITICAL' ? 'red' : 'amber'}>{ev.severity}</Badge>
                {ev.admin_review_status && <span className="text-slate-500">{ev.admin_review_status}</span>}
                <span className="text-slate-400">{formatDateTime(ev.occurred_at)}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={Boolean(selectedAttempt)} onClose={() => setSelectedAttempt(null)} title="Active Attempt Details">
        {selectedAttempt && (
          <div className="space-y-5 text-sm">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><p className="text-xs text-slate-500">Candidate</p><p className="mt-1 font-semibold">{selectedAttempt.student_name}</p></div>
              <div><p className="text-xs text-slate-500">Candidate ID</p><p className="mt-1 font-semibold">{selectedAttempt.student_code}</p></div>
              <div className="sm:col-span-2"><p className="text-xs text-slate-500">Examination</p><p className="mt-1 font-semibold">{selectedAttempt.exam_title}</p></div>
              <div><p className="text-xs text-slate-500">Started</p><p className="mt-1">{formatDateTime(selectedAttempt.started_at)}</p></div>
              <div><p className="text-xs text-slate-500">Violations</p><p className="mt-1"><Badge tone={selectedAttempt.violation_count > 0 ? 'red' : 'green'}>{selectedAttempt.violation_count}</Badge></p></div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Security timeline</h4>
              {attemptTimeline.loading ? (
                <Spinner label="Loading attempt events..." />
              ) : attemptTimeline.error ? (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{attemptTimeline.error}</p>
              ) : attemptTimeline.events.length === 0 ? (
                <p className="text-xs text-slate-500">No security events are recorded for this attempt.</p>
              ) : (
                <div className="space-y-2">
                  {attemptTimeline.events.map((event) => (
                    <div key={event.id} className="flex items-start justify-between rounded-lg border border-slate-200 px-3 py-2">
                      <div>
                        <p className="font-semibold text-slate-800">{event.event_type}</p>
                        {event.details_json && <p className="mt-1 text-xs text-slate-500">{event.details_json}</p>}
                      </div>
                      <div className="text-right">
                        <Badge tone={event.severity === 'CRITICAL' ? 'red' : 'amber'}>{event.severity}</Badge>
                        <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(event.occurred_at)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={settingsModal.open} onClose={() => setSettingsModal((current) => ({ ...current, open: false }))} title={`Security Settings: ${settingsModal.title}`}>
        {settingsModal.loading ? (
          <Spinner label="Loading security settings..." />
        ) : settingsModal.error ? (
          <div className="space-y-3">
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{settingsModal.error}</p>
            <Button variant="outline" onClick={() => openSecuritySettings({ exam_id: settingsModal.examId, exam_title: settingsModal.title })}>Retry</Button>
          </div>
        ) : settingsModal.data ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(settingsModal.data).filter(([, value]) => typeof value === 'boolean').map(([key, value]) => (
                <label key={key} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(e) => setSettingsModal((current) => ({
                      ...current,
                      data: { ...current.data, [key]: e.target.checked },
                    }))}
                  />
                  {key.replaceAll('_', ' ')}
                </label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {['max_tab_switch_violations', 'warning_threshold', 'session_idle_timeout_seconds'].map((key) => (
                settingsModal.data[key] !== undefined && (
                  <label key={key} className="text-xs font-medium text-slate-600">
                    {key.replaceAll('_', ' ')}
                    <input
                      type="number"
                      min={0}
                      value={settingsModal.data[key]}
                      onChange={(e) => setSettingsModal((current) => ({
                        ...current,
                        data: { ...current.data, [key]: Number(e.target.value) },
                      }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                )
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSettingsModal((current) => ({ ...current, open: false }))}>Cancel</Button>
              <Button onClick={saveSecuritySettings} loading={settingsModal.saving}>Save Settings</Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

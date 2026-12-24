import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle, Copy, Download, Eye, RefreshCw, RotateCcw, Search, Shield } from 'lucide-react';
import { examsApi, securityApi } from '../services/endpoints';
import { useAuth } from '../context/AuthContext';
import { Badge, Button, Card, Modal, PageHeader, Spinner, StatCard } from '../components/UI';
import { downloadCsv } from '../utils/dataTable';

export default function SecuritySettingsPage() {
  const { user } = useAuth();
  const isViewOnly = user?.role === 'EXAMINER';
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [search, setSearch] = useState('');
  const [policyFilter, setPolicyFilter] = useState('');
  const [sortAsc, setSortAsc] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [listError, setListError] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [savedSettings, setSavedSettings] = useState(null);
  const [controlSearch, setControlSearch] = useState('');
  const [copyFromExamId, setCopyFromExamId] = useState('');
  const [copying, setCopying] = useState(false);
  const retryExamList = async () => {
    setLoading(true);
    setListError('');
    try {
      const { data } = await examsApi.list();
      const list = data || [];
      setExams(list);
      if (list.length > 0) setSelectedExamId(list[0].id);
    } catch (err) {
      setListError(err.response?.data?.detail || 'Could not load examinations. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    examsApi
      .list()
      .then((res) => {
        if (!active) return;
        const list = res.data || [];
        setExams(list);
        if (list.length > 0) setSelectedExamId(list[0].id);
      })
      .catch((err) => {
        if (active) setListError(err.response?.data?.detail || 'Could not load examinations. Please retry.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedExamId) return;
    let active = true;
    setSettingsLoading(true);
    setSettingsError('');
    setSavedMsg('');
    setSettings(null);
    setSavedSettings(null);
    securityApi.getSettings(selectedExamId)
      .then((res) => {
        if (active) {
          setSettings(res.data);
          setSavedSettings(res.data);
        }
      })
      .catch((err) => {
        if (active) setSettingsError(err.response?.data?.detail || 'Could not load this examination’s security settings.');
      })
      .finally(() => {
        if (active) setSettingsLoading(false);
      });
    return () => { active = false; };
  }, [selectedExamId]);

  const filteredExams = useMemo(() => {
    const query = search.trim().toLowerCase();
    return exams
      .filter((exam) => {
        const matchesSearch = !query || `${exam.exam_code} ${exam.title}`.toLowerCase().includes(query);
        const matchesPolicy = !policyFilter
          || (policyFilter === 'PUBLISHED' ? exam.is_published : !exam.is_published);
        return matchesSearch && matchesPolicy;
      })
      .sort((a, b) => sortAsc
        ? String(a.title).localeCompare(String(b.title))
        : String(b.title).localeCompare(String(a.title)));
  }, [exams, search, policyFilter, sortAsc]);

  const exportSettings = () => {
    if (!settings) return;
    downloadCsv(`proctoring-settings-${selectedExamId}.csv`, [{
      Exam_ID: selectedExamId,
      Maximum_Violations: settings.max_tab_switch_violations,
      Warning_Threshold: settings.warning_threshold,
      Violation_Action: settings.violation_action,
      Idle_Timeout_Seconds: settings.session_idle_timeout_seconds,
      ...Object.fromEntries(Object.entries(settings).filter(([key]) => typeof key === 'string')),
    }]);
  };

  const dirty = Boolean(settings && savedSettings && JSON.stringify(settings) !== JSON.stringify(savedSettings));
  const refreshSettings = () => {
    if (dirty && !window.confirm('Discard unsaved policy changes and reload the saved configuration?')) return;
    const examId = selectedExamId;
    setSettingsLoading(true);
    setSettingsError('');
    setSavedMsg('');
    securityApi.getSettings(examId)
      .then((res) => {
        if (String(selectedExamId) !== String(examId)) return;
        setSettings(res.data);
        setSavedSettings(res.data);
      })
      .catch((err) => {
        if (String(selectedExamId) === String(examId)) setSettingsError(err.response?.data?.detail || 'Could not refresh security settings.');
      })
      .finally(() => {
        if (String(selectedExamId) === String(examId)) setSettingsLoading(false);
      });
  };

  const validationErrors = settings ? [
    Number(settings.max_tab_switch_violations) < 1 || Number(settings.max_tab_switch_violations) > 50
      ? 'Violation limit must be between 1 and 50.' : '',
    Number(settings.warning_threshold) < 0 || Number(settings.warning_threshold) >= Number(settings.max_tab_switch_violations)
      ? 'Final-warning threshold must be lower than the violation limit.' : '',
    Number(settings.session_idle_timeout_seconds) < 60 || Number(settings.session_idle_timeout_seconds) > 1800
      ? 'Inactivity timeout must be between 60 and 1,800 seconds.' : '',
  ].filter(Boolean) : [];

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedExamId || !settings || validationErrors.length || isViewOnly) return;
    setSaving(true);
    setSavedMsg('');
    setSettingsError('');
    try {
      await securityApi.updateSettings(selectedExamId, settings);
      setSavedSettings({ ...settings });
      setSavedMsg('Security configuration updated and audited.');
    } catch (err) {
      setSettingsError(err.response?.data?.detail || 'Could not save security configuration. Your edits are still available.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="Loading security configuration..." />;
  if (listError) return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      {listError} <Button variant="outline" size="sm" onClick={retryExamList}>Retry</Button>
    </div>
  );

  const toggles = [
    ['enable_proctoring', 'Enable Proctoring for this Examination'],
    ['require_fullscreen', 'Require Fullscreen Mode during Examination'],
    ['enable_tab_switch_warning', 'Display Tab-Switch & Focus-Loss Warning Banner'],
    ['auto_submit_on_violation', 'End Examination at the Violation Limit'],
    ['restrict_copy_paste', 'Restrict Copy, Cut & Paste inside Examination'],
    ['restrict_right_click', 'Disable Right-Click Context Menu'],
    ['enable_webcam_monitoring', 'Enable Optional Camera Face-Presence Checks (candidate consent required)'],
    ['require_microphone', 'Require Microphone Permission (audio is not recorded)'],
    ['enable_multiple_face_detection', 'Flag Multiple Faces for Administrator Review'],
    ['allow_mobile_exam', 'Allow Mobile Device Examinations'],
    ['single_session_only', 'Enforce Single Active Login Session per Student'],
  ];
  const visibleToggles = toggles.filter(([, label]) => label.toLowerCase().includes(controlSearch.trim().toLowerCase()));
  const readinessChecks = settings ? [
    ['Proctoring enabled', Boolean(settings.enable_proctoring)],
    ['Fullscreen required (when proctoring is on)', !settings.enable_proctoring || Boolean(settings.require_fullscreen)],
    ['Tab-switch warning shown (when proctoring is on)', !settings.enable_proctoring || Boolean(settings.enable_tab_switch_warning)],
    ['Single active session enforced', Boolean(settings.single_session_only)],
  ] : [];
  const applyBalancedPolicy = () => {
    if (isViewOnly || !settings) return;
    setSettings({
      ...settings,
      enable_proctoring: true,
      require_fullscreen: true,
      enable_tab_switch_warning: true,
      auto_submit_on_violation: true,
      restrict_copy_paste: true,
      restrict_right_click: true,
      single_session_only: true,
      max_tab_switch_violations: 3,
      warning_threshold: 2,
      violation_action: 'UNDER_REVIEW',
    });
    setSavedMsg('Balanced policy applied locally. Save to publish it.');
  };
  const copyPolicyFromExam = async () => {
    if (!copyFromExamId || !settings) return;
    const targetExamId = selectedExamId;
    const sourceExamId = copyFromExamId;
    setCopying(true);
    setSettingsError('');
    try {
      const { data } = await securityApi.getSettings(sourceExamId);
      if (String(selectedExamId) !== String(targetExamId)) return;
      setSettings({ ...data });
      setSavedMsg(`Policy copied from ${exams.find((exam) => String(exam.id) === String(sourceExamId))?.title || 'selected examination'}. Save to apply it here.`);
    } catch (err) {
      if (String(selectedExamId) === String(targetExamId)) setSettingsError(err.response?.data?.detail || 'Could not retrieve the source examination’s policy.');
    } finally {
      setCopying(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Proctoring & Security Settings"
        subtitle={
          isViewOnly
            ? 'View-only mode (Examiner): proctoring policies for your assigned examinations.'
            : 'Configure anti-cheating, browser proctoring, mobile restrictions, and session policies before publishing.'
        }
        actions={
          <div className="flex gap-2">
            {isViewOnly ? <Badge tone="amber">View Only</Badge> : null}
            <Button variant="outline" size="sm" onClick={refreshSettings} disabled={!selectedExamId || settingsLoading}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDetailsOpen(true)} disabled={!settings}>
              <Eye className="h-3.5 w-3.5" />
              Policy Summary
            </Button>
            <Button variant="outline" size="sm" onClick={exportSettings} disabled={!settings}>
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
          </div>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Examinations" value={exams.length} hint="Security configurations" icon={Shield} />
        <StatCard label="Violation Limit" value={settings?.max_tab_switch_violations ?? '—'} hint="Before ending attempt" tone="amber" />
        <StatCard label="Filtered Exams" value={filteredExams.length} hint="Matching search" tone="slate" />
      </div>

      <div className="mb-4 grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_140px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search examinations..." className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
        </div>
        <select value={policyFilter} onChange={(e) => setPolicyFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">All exam states</option>
          <option value="PUBLISHED">Published exams</option>
          <option value="DRAFT">Draft / archived exams</option>
        </select>
        <Button variant="outline" onClick={() => setSortAsc((value) => !value)}>Sort {sortAsc ? 'A–Z' : 'Z–A'}</Button>
      </div>

      <Card>
        <div className="mb-5">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Select Examination
          </label>
          <select
            value={selectedExamId}
            onChange={(e) => {
              if (!dirty || window.confirm('Discard unsaved policy changes and switch examinations?')) {
                setSelectedExamId(e.target.value);
                setCopyFromExamId('');
              }
            }}
            disabled={saving}
            className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {filteredExams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.exam_code} — {ex.title}
              </option>
            ))}
          </select>
        </div>
        {exams.length === 0 && !settingsLoading && (
          <p className="mb-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No examinations are available for security configuration.</p>
        )}

        {settingsError && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{settingsError}
          </div>
        )}
        {settingsLoading && <div className="mb-4"><Spinner label="Loading this examination’s policy..." /></div>}

        {savedMsg && (
          <div className="mb-4 rounded-lg border border-diaspark-200 bg-diaspark-50 px-4 py-2.5 text-xs font-semibold text-diaspark-900">
            {savedMsg}
          </div>
        )}

        {settings && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <p className="text-sm font-semibold text-slate-800">{dirty ? 'Unsaved policy changes' : 'Policy is up to date'}</p>
                <p className="text-xs text-slate-500">Changes apply only after saving this examination’s audited configuration.</p>
              </div>
              {!isViewOnly && (
                <Button type="button" variant="outline" size="sm" disabled={!dirty || saving} onClick={() => {
                  setSettings({ ...savedSettings });
                  setSavedMsg('');
                }}>
                  <RotateCcw className="h-3.5 w-3.5" /> Revert changes
                </Button>
              )}
            </div>

            <div className="grid gap-3 rounded-xl border border-diaspark-200 bg-diaspark-50/40 p-3 md:grid-cols-[1fr_auto]">
              <div>
                <p className="text-xs font-bold text-diaspark-900">Reuse an existing policy</p>
                <p className="mt-1 text-xs text-slate-600">Copy another examination’s saved settings into this draft. This does not save either examination.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select value={copyFromExamId} onChange={(e) => setCopyFromExamId(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs">
                  <option value="">Choose source exam…</option>
                  {exams.filter((exam) => String(exam.id) !== String(selectedExamId)).map((exam) => (
                    <option key={exam.id} value={exam.id}>{exam.exam_code} — {exam.title}</option>
                  ))}
                </select>
                <Button type="button" size="sm" variant="outline" disabled={!copyFromExamId || copying || isViewOnly} loading={copying} onClick={copyPolicyFromExam}>
                  <Copy className="h-3.5 w-3.5" /> Copy policy
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={isViewOnly} onClick={applyBalancedPolicy}>Apply balanced baseline</Button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800">Policy readiness</p>
                <Badge tone={readinessChecks.every(([, ready]) => ready) ? 'green' : 'amber'}>
                  {readinessChecks.filter(([, ready]) => ready).length}/{readinessChecks.length} core checks
                </Badge>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {readinessChecks.map(([label, ready]) => <p key={label} className="flex items-center gap-2 text-xs text-slate-700">
                  <CheckCircle className={`h-4 w-4 ${ready ? 'text-emerald-600' : 'text-slate-300'}`} />{label}
                </p>)}
              </div>
            </div>

            <div className="max-w-xs">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Maximum Recorded Violations Before Ending the Attempt
              </label>
              <input
                type="number"
                min="1"
                max="50"
                disabled={isViewOnly}
                value={settings.max_tab_switch_violations}
                onChange={(e) =>
                  setSettings((current) => {
                    const limit = Number(e.target.value);
                    return {
                      ...current,
                      max_tab_switch_violations: limit,
                      warning_threshold: Math.min(current.warning_threshold, Math.max(0, limit - 1)),
                    };
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="max-w-xs">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Final-Warning Threshold
                </label>
                <input
                  type="number"
                  min="0"
                  max={Math.max(0, settings.max_tab_switch_violations - 1)}
                  disabled={isViewOnly}
                  value={settings.warning_threshold}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      warning_threshold: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Action at Violation Limit
                </label>
                <select
                  value={settings.violation_action}
                  disabled={isViewOnly}
                  onChange={(e) => setSettings({ ...settings, violation_action: e.target.value })}
                  className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="UNDER_REVIEW">End attempt and require Admin review</option>
                  <option value="DISQUALIFY">Automatically disqualify candidate</option>
                </select>
              </div>
              <div className="max-w-xs">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Inactivity Timeout (seconds)
                </label>
                <input
                  type="number"
                  min="60"
                  max="1800"
                  disabled={isViewOnly}
                  value={settings.session_idle_timeout_seconds}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      session_idle_timeout_seconds: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mb-2 max-w-sm">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Find a security control</label>
              <input value={controlSearch} onChange={(e) => setControlSearch(e.target.value)} placeholder="Filter controls by name…" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {visibleToggles.map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-diaspark-50/40 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-800">
                    <Shield className="h-4 w-4 text-diaspark-700 shrink-0" />
                    {label}
                  </span>
                  <input
                    type="checkbox"
                    disabled={isViewOnly}
                    checked={Boolean(settings[key])}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                    className="h-4 w-4 rounded text-diaspark-700 focus:ring-diaspark-600"
                  />
                </label>
              ))}
              {visibleToggles.length === 0 && <p className="text-sm text-slate-500">No controls match that search.</p>}
            </div>

            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              Camera checks process sampled frames on the backend and do not save images. Face detection is
              best effort and does not reliably detect gaze. A normal browser cannot block every external
              website, AI application, operating-system screenshot, or external camera; use a managed
              lockdown browser for stronger controls.
            </p>

            {validationErrors.length > 0 && (
              <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold">Resolve these policy issues before saving:</p>
                <ul className="mt-1 list-inside list-disc">{validationErrors.map((message) => <li key={message}>{message}</li>)}</ul>
              </div>
            )}

            {!isViewOnly && (
              <div className="flex justify-end pt-2">
                <Button type="submit" loading={saving} disabled={validationErrors.length > 0 || !dirty}>
                  {dirty ? 'Save Security Configuration' : 'Configuration Saved'}
                </Button>
              </div>
            )}
          </form>
        )}
      </Card>

      <Modal open={detailsOpen} onClose={() => setDetailsOpen(false)} title="Proctoring Policy Summary">
        {settings && (
          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div><p className="text-xs text-slate-500">Violation Limit</p><p className="mt-1 font-semibold">{settings.max_tab_switch_violations}</p></div>
            <div><p className="text-xs text-slate-500">Warning Threshold</p><p className="mt-1 font-semibold">{settings.warning_threshold}</p></div>
            <div><p className="text-xs text-slate-500">Violation Action</p><p className="mt-1 font-semibold">{settings.violation_action}</p></div>
            <div><p className="text-xs text-slate-500">Idle Timeout</p><p className="mt-1 font-semibold">{settings.session_idle_timeout_seconds} seconds</p></div>
            <div className="sm:col-span-2"><p className="text-xs text-slate-500">Enabled Controls</p><p className="mt-2 text-xs leading-relaxed text-slate-700">{toggles.filter(([key]) => Boolean(settings[key])).map(([, label]) => label).join(' • ') || 'No controls enabled'}</p></div>
          </div>
        )}
      </Modal>
    </div>
  );
}

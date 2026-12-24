import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, RefreshCw, Search, X } from 'lucide-react';
import { adminResultsApi, collegesApi, drivesApi, examsApi } from '../services/endpoints';
import { Button, Card, PageHeader, StatCard } from '../components/UI';
import { formatDateTime } from '../utils/formatters';

export default function ExcelReportsPage() {
  const [colleges, setColleges] = useState([]);
  const [drives, setDrives] = useState([]);
  const [exams, setExams] = useState([]);
  const [history, setHistory] = useState([]);
  const [downloading, setDownloading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [setupLoading, setSetupLoading] = useState(true);
  const [setupError, setSetupError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [datePreset, setDatePreset] = useState('');
  const [historySort, setHistorySort] = useState('NEWEST');
  const [minimumRows, setMinimumRows] = useState('');
  const [maximumRows, setMaximumRows] = useState('');
  const [filenamePrefix, setFilenamePrefix] = useState('Diaspark_Hiring_Report');

  const [filters, setFilters] = useState({
    college_id: '',
    drive_id: '',
    exam_id: '',
    branch: '',
    pass_fail_status: '',
    start_date: '',
    end_date: '',
  });

  const loadHistory = () => {
    setHistoryLoading(true);
    setHistoryError('');
    adminResultsApi.exportHistory()
      .then((res) => setHistory(res.data || []))
      .catch((error) => setHistoryError(error?.response?.data?.detail || 'Unable to load export history.'))
      .finally(() => setHistoryLoading(false));
  };

  useEffect(() => {
    setSetupLoading(true);
    setSetupError('');
    Promise.all([collegesApi.list(), drivesApi.list(), examsApi.list()])
      .then(([c, d, e]) => {
        setColleges(c.data || []);
        setDrives(d.data || []);
        setExams(e.data || []);
      })
      .catch((error) => setSetupError(error?.response?.data?.detail || 'Unable to load report filters.'))
      .finally(() => setSetupLoading(false));
    loadHistory();
  }, []);

  const handleDownload = async () => {
    setDownloadError('');
    if (filters.start_date && filters.end_date && filters.start_date > filters.end_date) {
      setDownloadError('Start date must be on or before end date.');
      return;
    }
    setDownloading(true);
    try {
      const cleanParams = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '')
      );
      const res = await adminResultsApi.exportExcel(cleanParams);
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safePrefix = filenamePrefix.trim().replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_') || 'Diaspark_Hiring_Report';
      link.setAttribute('download', `${safePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      loadHistory();
    } catch (error) {
      setDownloadError(error?.response?.data?.detail || 'Unable to generate the Excel workbook.');
    } finally {
      setDownloading(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    const min = minimumRows === '' ? null : Number(minimumRows);
    const max = maximumRows === '' ? null : Number(maximumRows);
    return history
      .filter((item) => {
        const matchesSearch = !query || `${item.file_name} ${item.row_count}`.toLowerCase().includes(query);
        const rows = Number(item.row_count || 0);
        const matchesMin = min === null || rows >= min;
        const matchesMax = max === null || rows <= max;
        return matchesSearch && matchesMin && matchesMax;
      })
      .sort((a, b) => {
        if (historySort === 'NAME') return String(a.file_name || '').localeCompare(String(b.file_name || ''));
        if (historySort === 'ROWS_DESC') return Number(b.row_count || 0) - Number(a.row_count || 0);
        if (historySort === 'ROWS_ASC') return Number(a.row_count || 0) - Number(b.row_count || 0);
        const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return historySort === 'OLDEST' ? diff : -diff;
      });
  }, [history, historySearch, historySort, minimumRows, maximumRows]);

  const filteredDrives = useMemo(
    () => !filters.college_id ? drives : drives.filter((drive) => !drive.college_id || String(drive.college_id) === String(filters.college_id)),
    [drives, filters.college_id]
  );

  const filteredExams = useMemo(
    () => !filters.drive_id ? exams : exams.filter((exam) => !exam.drive_id || String(exam.drive_id) === String(filters.drive_id)),
    [exams, filters.drive_id]
  );

  const activeFilterCount = Object.values(filters).filter((value) => value !== '').length;
  const totalHistoryRows = history.reduce((sum, item) => sum + Number(item.row_count || 0), 0);

  const applyDatePreset = (preset) => {
    setDatePreset(preset);
    const today = new Date();
    const end = today.toISOString().slice(0, 10);
    if (!preset) {
      setFilters((current) => ({ ...current, start_date: '', end_date: '' }));
      return;
    }
    const days = preset === 'TODAY' ? 0 : preset === '7_DAYS' ? 6 : 29;
    const start = new Date(today);
    start.setDate(today.getDate() - days);
    setFilters((current) => ({ ...current, start_date: start.toISOString().slice(0, 10), end_date: end }));
  };

  const removeFilter = (key) => setFilters((current) => ({ ...current, [key]: '' }));

  const clearFilters = () => {
    setFilters({
      college_id: '',
      drive_id: '',
      exam_id: '',
      branch: '',
      pass_fail_status: '',
      start_date: '',
      end_date: '',
    });
    setDatePreset('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Excel Result Management"
        subtitle="Export comprehensive 6-sheet recruitment workbooks (.xlsx) filtered by drive, college, exam, branch, date, or pass/fail status."
        actions={
          <Button variant="outline" onClick={clearFilters}>
            Clear Filters
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Campus Drives" value={drives.length} hint="Available filters" />
        <StatCard label="Examinations" value={exams.length} hint="Available result sources" tone="emerald" />
        <StatCard label="Export History" value={history.length} hint="Generated workbooks" tone="amber" />
        <StatCard label="Historical Rows" value={totalHistoryRows} hint="Rows across export records" tone="slate" />
      </div>

      {(setupLoading || setupError) && (
        <div className={`flex items-center justify-between rounded-lg border px-4 py-2 text-xs ${
          setupError ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-200 bg-slate-50 text-slate-500'
        }`}>
          <span>{setupError || 'Loading report filters...'}</span>
          {setupError && (
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
              Reload
            </Button>
          )}
        </div>
      )}

      <Card title="Configure 6-Sheet Excel Export">
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <select
            value={filters.drive_id}
            onChange={(e) => setFilters({ ...filters, drive_id: e.target.value, exam_id: '' })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Campus Drives</option>
            {filteredDrives.map((d) => (
              <option key={d.id} value={d.id}>{d.title}</option>
            ))}
          </select>

          <select
            value={filters.college_id}
            onChange={(e) => setFilters({ ...filters, college_id: e.target.value, drive_id: '', exam_id: '' })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Colleges</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={filters.exam_id}
            onChange={(e) => setFilters({ ...filters, exam_id: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Examinations</option>
            {filteredExams.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.title}</option>
            ))}
          </select>

          <select
            value={filters.pass_fail_status}
            onChange={(e) => setFilters({ ...filters, pass_fail_status: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Pass & Fail (All)</option>
            <option value="PASS">Passed Only</option>
            <option value="FAIL">Failed Only</option>
          </select>

          <input
            type="text"
            placeholder="Branch (e.g., Computer Science)"
            value={filters.branch}
            onChange={(e) => setFilters({ ...filters, branch: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <Button onClick={handleDownload} loading={downloading}>
            <Download className="h-4 w-4" />
            Download 6-Sheet Excel
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[180px_minmax(220px,1fr)]">
          <select value={datePreset} onChange={(e) => applyDatePreset(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">Custom date range</option>
            <option value="TODAY">Today</option>
            <option value="7_DAYS">Last 7 days</option>
            <option value="30_DAYS">Last 30 days</option>
          </select>
          <label className="text-xs font-medium text-slate-600">
            Download filename prefix
            <input
              value={filenamePrefix}
              onChange={(e) => setFilenamePrefix(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Diaspark_Hiring_Report"
            />
          </label>
        </div>

        {activeFilterCount > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">{activeFilterCount} active</span>
            {Object.entries(filters).filter(([, value]) => value !== '').map(([key, value]) => (
              <button
                key={key}
                type="button"
                onClick={() => removeFilter(key)}
                className="inline-flex items-center gap-1 rounded-full border border-diaspark-200 bg-diaspark-50 px-2.5 py-1 text-xs text-diaspark-800"
                title={`Remove ${key.replaceAll('_', ' ')}`}
              >
                {key.replaceAll('_', ' ')}: {value}
                <X className="h-3 w-3" />
              </button>
            ))}
          </div>
        )}

        {downloadError && (
          <div className="mt-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
            <span>{downloadError}</span>
            <Button variant="outline" size="sm" onClick={handleDownload} loading={downloading}>Retry</Button>
          </div>
        )}

        <div className="mt-5 grid gap-2 sm:grid-cols-3 text-xs text-diaspark-900 bg-diaspark-50/70 p-4 rounded-xl border border-diaspark-100">
          <div>• Sheet 1: All Student Results (25 columns)</div>
          <div>• Sheet 2: Passed Students</div>
          <div>• Sheet 3: Failed Students</div>
          <div>• Sheet 4: Question-wise Answer Evaluation</div>
          <div>• Sheet 5: Security Violation Reports</div>
          <div>• Sheet 6: Interview Evaluation</div>
        </div>
      </Card>

      <Card title="Recent Excel Exports">
        <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(220px,1fr)_180px_110px_110px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} placeholder="Search export file or row count..." className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm" />
          </div>
          <select value={historySort} onChange={(e) => setHistorySort(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="NEWEST">Newest first</option>
            <option value="OLDEST">Oldest first</option>
            <option value="ROWS_DESC">Most rows</option>
            <option value="ROWS_ASC">Fewest rows</option>
            <option value="NAME">Filename A–Z</option>
          </select>
          <input type="number" min="0" value={minimumRows} onChange={(e) => setMinimumRows(e.target.value)} placeholder="Min rows" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input type="number" min="0" value={maximumRows} onChange={(e) => setMaximumRows(e.target.value)} placeholder="Max rows" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <Button variant="outline" size="sm" onClick={loadHistory} loading={historyLoading}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
        {historyLoading ? (
          <p className="text-sm text-slate-500">Loading export history...</p>
        ) : historyError ? (
          <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <span>{historyError}</span>
            <Button variant="outline" size="sm" onClick={loadHistory} loading={historyLoading}>Retry</Button>
          </div>
        ) : filteredHistory.length === 0 ? (
          <p className="text-sm text-slate-500">No Excel reports exported yet.</p>
        ) : (
          <div className="space-y-2">
            {filteredHistory.map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-diaspark-700" />
                  <span className="font-semibold text-slate-900">{h.file_name}</span>
                  <span className="text-slate-500">({h.row_count} rows)</span>
                </div>
                <span className="text-slate-400">{formatDateTime(h.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

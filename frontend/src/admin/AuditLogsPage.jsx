import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ChevronLeft, ChevronRight, Copy, Download, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { adminSystemApi } from '../services/endpoints';
import { Badge, Button, Card, Modal, PageHeader, Spinner, StatCard } from '../components/UI';
import { formatDateTime } from '../utils/formatters';
import { downloadCsv } from '../utils/dataTable';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [sortNewest, setSortNewest] = useState(true);
  const [selectedLog, setSelectedLog] = useState(null);
  const [error, setError] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [ipFilter, setIpFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedLogIds, setSelectedLogIds] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [compactRows, setCompactRows] = useState(false);
  const [copied, setCopied] = useState(false);
  const [liveStream, setLiveStream] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    adminSystemApi
      .auditLogs()
      .then((res) => setLogs(res.data || []))
      .catch((err) => {
        setError(err.response?.data?.detail || 'Could not load audit logs. Please try again.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!liveStream) return undefined;
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [liveStream]);

  const actions = [...new Set(logs.map((log) => log.action).filter(Boolean))].sort();
  const entities = [...new Set(logs.map((log) => log.entity_type).filter(Boolean))].sort();
  const actors = [...new Set(logs.map((log) => log.actor_email).filter(Boolean))].sort();
  const ipAddresses = [...new Set(logs.map((log) => log.ip_address).filter(Boolean))].sort();
  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs
      .filter((log) => {
        const haystack = [
          log.actor_email,
          log.action,
          log.entity_type,
          log.entity_id,
          log.ip_address,
        ].join(' ').toLowerCase();
        return (!query || haystack.includes(query))
          && (!actionFilter || log.action === actionFilter)
          && (!entityFilter || log.entity_type === entityFilter)
          && (!actorFilter || (log.actor_email || 'System') === actorFilter)
          && (!ipFilter || log.ip_address === ipFilter)
          && (!dateFrom || new Date(log.created_at) >= new Date(`${dateFrom}T00:00:00`))
          && (!dateTo || new Date(log.created_at) <= new Date(`${dateTo}T23:59:59`));
      })
      .sort((a, b) => {
        const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return sortNewest ? -diff : diff;
      });
  }, [logs, search, actionFilter, entityFilter, sortNewest, actorFilter, ipFilter, dateFrom, dateTo]);

  const exportLogs = () => {
    downloadCsv('audit-logs.csv', filteredLogs.map((log) => ({
      Timestamp: log.created_at,
      Actor: log.actor_email || 'System',
      Action: log.action,
      Entity: log.entity_type,
      Entity_ID: log.entity_id || '',
      IP_Address: log.ip_address || '',
    })));
  };

  const exportSelectedLogs = () => {
    const selected = filteredLogs.filter((log) => selectedLogIds.includes(log.id));
    downloadCsv('selected-audit-logs.csv', selected.map((log) => ({
      Timestamp: log.created_at,
      Actor: log.actor_email || 'System',
      Action: log.action,
      Entity: log.entity_type,
      Entity_ID: log.entity_id || '',
      IP_Address: log.ip_address || '',
    })));
  };

  const copyLogDetails = async (log) => {
    const summary = [
      formatDateTime(log.created_at),
      log.actor_email || 'System',
      log.action,
      `${log.entity_type}${log.entity_id ? ` (${log.entity_id})` : ''}`,
      log.ip_address || 'No IP recorded',
    ].join(' | ');
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(String(log.id));
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('Could not copy the audit event. Clipboard access is unavailable.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedLogs = filteredLogs.slice((safePage - 1) * pageSize, safePage * pageSize);
  const actionCounts = actions.map((action) => ({
    action,
    count: logs.filter((log) => log.action === action).length,
  })).sort((a, b) => b.count - a.count);

  if (loading) return <Spinner label="Loading audit logs..." />;

  return (
    <div>
      <PageHeader
        title="Application Audit Logs"
        subtitle="Immutable record of authentication events, manual mark overrides, security configuration updates, and exports."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button variant="secondary" onClick={exportLogs} disabled={filteredLogs.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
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

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Events" value={logs.length} hint="All recorded actions" icon={Activity} />
        <StatCard label="Unique Actors" value={new Set(logs.map((log) => log.actor_email).filter(Boolean)).size} hint="Users appearing in logs" icon={ShieldCheck} />
        <StatCard label="Filtered Results" value={filteredLogs.length} hint="Matching current view" icon={Search} tone="amber" />
        <StatCard
          label="Top Action"
          value={actionCounts[0]?.action || '—'}
          hint={actionCounts[0] ? `${actionCounts[0].count} recorded events` : 'No actions recorded'}
          icon={Activity}
          tone="slate"
        />
      </div>

      <Card>
        <div className="mb-4 grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search actor, action, entity or IP..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All actions</option>
            {actions.map((action) => <option key={action} value={action}>{action}</option>)}
          </select>
          <select value={entityFilter} onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All entities</option>
            {entities.map((entity) => <option key={entity} value={entity}>{entity}</option>)}
          </select>
          <select value={actorFilter} onChange={(e) => { setActorFilter(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All actors</option>
            <option value="System">System</option>
            {actors.map((actor) => <option key={actor} value={actor}>{actor}</option>)}
          </select>
          <select value={ipFilter} onChange={(e) => { setIpFilter(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="">All IP addresses</option>
            {ipAddresses.map((ip) => <option key={ip} value={ip}>{ip}</option>)}
          </select>
        </div>
        <div className="mb-4 grid gap-3 md:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">From date</label>
            <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">To date</label>
            <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Rows per page</label>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              {[10, 25, 50].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setSearch(''); setActionFilter(''); setEntityFilter(''); setActorFilter('');
              setIpFilter(''); setDateFrom(''); setDateTo(''); setPage(1); setSelectedLogIds([]);
            }}
            className="mt-5"
          >
            Reset Filters
          </Button>
          <Button variant={compactRows ? 'secondary' : 'outline'} onClick={() => setCompactRows((value) => !value)} className="mt-5">
            {compactRows ? 'Comfortable Rows' : 'Compact Rows'}
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-diaspark-50/70 font-semibold uppercase text-diaspark-900">
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all audit events on this page"
                    checked={pagedLogs.length > 0 && pagedLogs.every((log) => selectedLogIds.includes(log.id))}
                    onChange={(event) => {
                      const pageIds = pagedLogs.map((log) => log.id);
                      setSelectedLogIds((current) => event.target.checked
                        ? [...new Set([...current, ...pageIds])]
                        : current.filter((id) => !pageIds.includes(id)));
                    }}
                  />
                </th>
                <th className="px-4 py-3">
                  <button type="button" onClick={() => setSortNewest((value) => !value)} className="hover:text-diaspark-700">
                    Timestamp {sortNewest ? '↓' : '↑'}
                  </button>
                </th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedLogs.map((log) => (
                <tr key={log.id} className="cursor-pointer hover:bg-diaspark-50/30" onClick={() => setSelectedLog(log)}>
                  <td className={`${compactRows ? 'px-4 py-1.5' : 'px-4 py-3'}`}>
                    <input
                      type="checkbox"
                      checked={selectedLogIds.includes(log.id)}
                      onChange={(event) => {
                        event.stopPropagation();
                        setSelectedLogIds((current) => event.target.checked
                          ? [...current, log.id]
                          : current.filter((id) => id !== log.id));
                      }}
                      onClick={(event) => event.stopPropagation()}
                    />
                  </td>
                  <td className={`${compactRows ? 'px-4 py-1.5' : 'px-4 py-3'} text-slate-500`}>{formatDateTime(log.created_at)}</td>
                  <td className={`${compactRows ? 'px-4 py-1.5' : 'px-4 py-3'} font-medium text-slate-900`}>
                    {log.actor_email || 'System'}
                  </td>
                  <td className={compactRows ? 'px-4 py-1.5' : 'px-4 py-3'}>
                    <Badge tone="green">{log.action}</Badge>
                  </td>
                  <td className={`${compactRows ? 'px-4 py-1.5' : 'px-4 py-3'} text-slate-600`}>
                    {log.entity_type} {log.entity_id ? `(${log.entity_id})` : ''}
                  </td>
                  <td className={`${compactRows ? 'px-4 py-1.5' : 'px-4 py-3'} text-slate-500`}>{log.ip_address || '—'}</td>
                  <td className={`${compactRows ? 'px-4 py-1.5' : 'px-4 py-3'} text-right`}>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={(event) => { event.stopPropagation(); copyLogDetails(log); }}>
                        <Copy className="h-3.5 w-3.5" />
                        {copied === String(log.id) ? 'Copied' : 'Copy'}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={(event) => { event.stopPropagation(); setSelectedLog(log); }}>View</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr><td colSpan="7" className="px-4 py-8 text-center text-slate-500">No audit logs match the selected filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="text-xs text-slate-500">
            {filteredLogs.length === 0
              ? '0 events'
              : `${(safePage - 1) * pageSize + 1}-${Math.min(safePage * pageSize, filteredLogs.length)} of ${filteredLogs.length}`}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={exportSelectedLogs} disabled={selectedLogIds.length === 0}>
              <Download className="h-3.5 w-3.5" />
              Export Selected ({selectedLogIds.length})
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={safePage <= 1}>
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <span className="text-xs text-slate-600">Page {safePage} of {totalPages}</span>
            <Button variant="outline" size="sm" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={safePage >= totalPages}>
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      <Modal open={Boolean(selectedLog)} onClose={() => setSelectedLog(null)} title="Audit Event Details">
        {selectedLog && (
          <dl className="grid gap-4 sm:grid-cols-2 text-sm">
            <div><dt className="text-xs text-slate-500">Timestamp</dt><dd className="mt-1 font-medium">{formatDateTime(selectedLog.created_at)}</dd></div>
            <div><dt className="text-xs text-slate-500">Actor</dt><dd className="mt-1 font-medium">{selectedLog.actor_email || 'System'}</dd></div>
            <div><dt className="text-xs text-slate-500">Action</dt><dd className="mt-1"><Badge tone="green">{selectedLog.action}</Badge></dd></div>
            <div><dt className="text-xs text-slate-500">IP Address</dt><dd className="mt-1 font-medium">{selectedLog.ip_address || '—'}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Entity</dt><dd className="mt-1 font-medium">{selectedLog.entity_type} {selectedLog.entity_id ? `(${selectedLog.entity_id})` : ''}</dd></div>
          </dl>
        )}
      </Modal>
    </div>
  );
}

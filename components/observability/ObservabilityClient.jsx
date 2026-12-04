'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { LogHistogram, TimeSeries, TraceWaterfall, Gauge } from '@/components/charts/Charts';
import { getLogs, seriesFor, traceSamples } from '@/lib/sim/selectors';
import { relTime, sevLabel } from '@/lib/format';

const VIEWS = ['Metrics', 'Logs', 'Traces', 'SLOs', 'Alerts'];
const QUERIES = {
  'sum(rate(http_requests_total[5m]))': { metric: 'rps', label: 'requests / sec' },
  'histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m]))': { metric: 'p99', label: 'p99 latency' },
  'sum(rate(container_cpu_usage_seconds_total[5m])) by (pod)': { metric: 'cpu', label: 'CPU utilisation' },
  'container_memory_working_set_bytes': { metric: 'memory', label: 'memory working set' },
  'sum(increase(kube_pod_container_status_restarts_total[1h]))': { metric: 'restarts', label: 'restarts / hour' },
  'sum(rate(log_lines_total[5m])) by (service)': { metric: 'logVolume', label: 'log lines / sec' },
};

function parseQuery(query) {
  const found = Object.entries(QUERIES).find(([q]) => q.toLowerCase().replaceAll(' ', '') === query.toLowerCase().replaceAll(' ', ''));
  if (found) return { ...found[1], ok: true };
  const metricMatch = query.match(/http_requests_total|http_request_duration_seconds|container_cpu_usage_seconds_total|container_memory_working_set_bytes|kube_pod_container_status_restarts_total|log_lines_total/);
  if (!metricMatch) return { ok: false, error: 'Unknown metric. Try one of the examples under the query bar.' };
  const map = {
    http_requests_total: 'rps',
    http_request_duration_seconds: 'p99',
    container_cpu_usage_seconds_total: 'cpu',
    container_memory_working_set_bytes: 'memory',
    kube_pod_container_status_restarts_total: 'restarts',
    log_lines_total: 'logVolume',
  };
  return { ok: true, metric: map[metricMatch[0]], label: metricMatch[0] };
}

export default function ObservabilityClient() {
  const sim = useSim();
  const router = useRouter();
  const search = useSearchParams();
  const { state, apply, toast } = sim;
  const view = (search.get('view') || 'metrics').toLowerCase();
  const setView = (v) => router.push(`/ops/observability?view=${v.toLowerCase()}`);
  const [query, setQuery] = useState('sum(rate(http_requests_total[5m]))');
  const [activeQuery, setActiveQuery] = useState(query);
  const [queryError, setQueryError] = useState('');
  const [service, setService] = useState('all');
  const [logLevel, setLogLevel] = useState('all');
  const [logPrevious, setLogPrevious] = useState(false);
  const [logSearch, setLogSearch] = useState('');
  const [live, setLive] = useState(true);
  const [liveLines, setLiveLines] = useState([]);
  const [savedSearches, setSavedSearches] = useState([]);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertForm, setAlertForm] = useState({ title: '', query: 'level:error service:checkout-api', severity: 3 });
  const [selectedTrace, setSelectedTrace] = useState(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('stevedore:v1:log-searches');
      if (raw) setSavedSearches(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    if (!live || view !== 'logs') return undefined;
    const id = window.setInterval(() => {
      const pods = state.pods.filter((p) => p.clusterId === state.activeClusterId && p.ready);
      const pod = pods[Math.floor(Math.random() * Math.max(1, pods.length))];
      if (!pod) return;
      const levels = ['info', 'info', 'info', 'warn', 'error'];
      const level = levels[Math.floor(Math.random() * levels.length)];
      const messages = {
        info: [`GET /v1/health 200 ${2 + Math.floor(Math.random() * 20)}ms`, `otel export ok spans=${4 + Math.floor(Math.random() * 30)}`, `request completed status=200 duration=${10 + Math.floor(Math.random() * 80)}ms`],
        warn: [`upstream latency above baseline: ${120 + Math.floor(Math.random() * 200)}ms`, 'retry budget at 68%'],
        error: ['context deadline exceeded', 'upstream connect error or disconnect/reset', 'no healthy upstream'],
      };
      const line = {
        id: `live-${Date.now()}`,
        ts: new Date().toISOString(),
        level,
        podName: pod.name,
        service: pod.workloadName,
        message: messages[level][Math.floor(Math.random() * messages[level].length)],
        fields: { trace_id: Math.random().toString(16).slice(2, 14) },
        live: true,
      };
      setLiveLines((lines) => [line, ...lines].slice(0, 30));
    }, 2400);
    return () => window.clearInterval(id);
  }, [live, view, state.activeClusterId, state.pods]);

  const parsed = useMemo(() => parseQuery(activeQuery), [activeQuery]);
  const metric = parsed.ok ? parsed.metric : 'rps';
  const range = state.timeRange;
  const metricSeries = seriesFor(state, { metric, clusterId: state.activeClusterId, service: service === 'all' ? undefined : service, range });
  const services = [...new Set(state.workloads.map((w) => w.name))].sort();
  const storedLogs = getLogs(state, { clusterId: state.activeClusterId, namespace: 'all', service: service === 'all' ? undefined : service, level: logLevel, previous: logPrevious, search: logSearch, limit: 100 });
  const histogramLogs = getLogs(state, { clusterId: state.activeClusterId, namespace: 'all', service: service === 'all' ? undefined : service, limit: 5000 });
  const logs = [...liveLines.filter((l) => (service === 'all' || l.service === service) && (logLevel === 'all' || l.level === logLevel) && (!logSearch || l.message.toLowerCase().includes(logSearch.toLowerCase()))), ...storedLogs].slice(0, 120);
  const bins = useMemo(() => {
    const now = Date.parse(state.clock);
    return Array.from({ length: 18 }, (_, i) => {
      const start = now - (18 - i) * 10 * 60_000;
      const end = start + 10 * 60_000;
      const bucket = histogramLogs.filter((l) => Date.parse(l.ts) >= start && Date.parse(l.ts) < end);
      return { label: new Date(start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }), error: bucket.filter((l) => l.level === 'error').length, warn: bucket.filter((l) => l.level === 'warn').length, info: bucket.filter((l) => l.level === 'info').length };
    });
  }, [histogramLogs, state.clock]);
  const traces = traceSamples(state);
  const activeTrace = selectedTrace ? traces.find((t) => t.id === selectedTrace) : traces[0];
  const firing = state.alerts.filter((a) => a.status === 'firing');

  function runQuery(e) {
    e.preventDefault();
    const result = parseQuery(query);
    if (!result.ok) {
      setQueryError(result.error);
      return;
    }
    setQueryError('');
    setActiveQuery(query);
    sim.track('log_search_run', { family: 'promql', has_filters: query.includes('{') });
  }

  function saveSearch() {
    const s = { id: `ss-${Date.now()}`, query: logSearch || `${logLevel} / ${service}`, level: logLevel, service, previous: logPrevious, at: new Date().toISOString() };
    const next = [s, ...savedSearches].slice(0, 8);
    setSavedSearches(next);
    window.localStorage.setItem('stevedore:v1:log-searches', JSON.stringify(next));
    toast({ title: 'Search saved', message: 'It is local to this browser, which is honest for a demo.', type: 'success' });
  }

  function createAlert(e) {
    e.preventDefault();
    if (!alertForm.title.trim()) return;
    apply({ type: 'CREATE_LOG_ALERT', ...alertForm, clusterId: state.activeClusterId, service: service === 'all' ? undefined : service });
    setAlertOpen(false);
    toast({ title: 'Log alert created', message: 'It is now in the alert queue. Acknowledge it like a real one.', type: 'success' });
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Telemetry / four signals</span>
          <h1>Observability</h1>
          <div className="sub">Metrics, logs, traces, SLOs, alerts. Query the thing, correlate the thing, and page a human only when it is worth waking up.</div>
        </div>
        <div className="head-actions">
          <select className="select" value={range} onChange={(e) => apply({ type: 'SET_RANGE', range: e.target.value })} aria-label="Time range">
            {['15m', '1h', '6h', '24h', '7d'].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <span className={`status ${state.paused ? 'degraded' : 'healthy'}`}><span className="dot" /> {state.paused ? 'paused' : 'live'}</span>
        </div>
      </div>

      <div className="segmented obs-tabs" role="tablist" aria-label="Observability views">
        {VIEWS.map((v) => <button key={v} data-active={view === v.toLowerCase()} onClick={() => setView(v)} role="tab" aria-selected={view === v.toLowerCase()}>{v}{v === 'Alerts' && firing.length ? <span className="nav-count">{firing.length}</span> : null}</button>)}
      </div>

      {view === 'metrics' ? (
        <>
          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Query</h3><span className="unit">PromQL-lite · safe subset</span></div><span className={`badge ${queryError ? 'coral' : 'lime'}`}>{queryError ? 'parse error' : 'parsed'}</span></div>
            <div className="panel-body">
              <form className="query-bar" onSubmit={runQuery}>
                <span className="query-prefix mono">sum</span>
                <input className="query-input mono" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Metric query" />
                <button className="btn btn-primary btn-sm" type="submit">Run</button>
              </form>
              {queryError ? <div className="error-box" style={{ marginTop: 8 }}>{queryError}</div> : null}
              <div className="query-examples">{Object.keys(QUERIES).map((q) => <button key={q} className="query-example mono" onClick={() => { setQuery(q); setActiveQuery(q); setQueryError(''); }}>{q}</button>)}</div>
            </div>
          </section>
          <div className="grid grid-12" style={{ marginTop: 14 }}>
            <section className="panel col-9">
              <div className="panel-head"><div className="panel-title"><h3>{parsed.label || 'result'}</h3><span className="unit">{state.activeClusterId} · {range}</span></div><div className="panel-tools"><select className="select" style={{ minHeight: 28, fontSize: 10, width: 150 }} value={service} onChange={(e) => setService(e.target.value)}><option value="all">all services</option>{services.map((s) => <option key={s} value={s}>{s}</option>)}</select><span className="badge ghost">range</span></div></div>
              <div className="panel-body" style={{ paddingTop: 8 }}><TimeSeries series={[{ id: metric, label: parsed.label || metric, data: metricSeries, color: metric === 'errors' ? 'var(--coral)' : metric === 'p99' ? 'var(--ice)' : 'var(--lime)' }]} height={260} format={(v) => (metric === 'rps' || metric === 'logVolume' ? Math.round(v) : metric === 'cpu' || metric === 'memory' ? `${Math.round(v * 100)}%` : Math.round(v))} ariaLabel="Prometheus-style metric chart" /></div>
            </section>
            <section className="panel col-3">
              <div className="panel-head"><div className="panel-title"><h3>Instant</h3><span className="unit">last value</span></div></div>
              <div className="panel-body">
                <div className="instant-value">{metricSeries.length ? Math.round(metricSeries[metricSeries.length - 1].v * 100) / 100 : '—'}</div>
                <div className="mono-label">latest sample</div>
                <div className="divider" />
                <div className="posture-line"><span>samples</span><b>{metricSeries.length}</b></div>
                <div className="posture-line"><span>step</span><b>{range === '7d' ? '3h' : range === '24h' ? '30m' : '1m'}</b></div>
                <div className="posture-line"><span>source</span><b>sim</b></div>
                <button className="btn btn-sm" style={{ width: '100%', marginTop: 10 }} onClick={() => navigator.clipboard?.writeText(activeQuery)}><Icon name="copy" size={12} /> Copy query</button>
              </div>
            </section>
            <section className="panel col-12">
              <div className="panel-head"><div className="panel-title"><h3>Result table</h3><span className="unit">accessible fallback</span></div></div>
              <div className="table-wrap" style={{ maxHeight: 220, overflowY: 'auto' }}><table className="data-table compact"><thead><tr><th>Time (UTC)</th><th className="right">Value</th></tr></thead><tbody>{metricSeries.slice(-12).reverse().map((d) => <tr key={d.t}><td className="mono">{new Date(d.t).toISOString().slice(11, 19)}</td><td className="num right">{d.v.toFixed(3)}</td></tr>)}</tbody></table></div>
            </section>
          </div>
        </>
      ) : null}

      {view === 'logs' ? (
        <>
          <div className="log-toolbar panel">
            <div className="search-input" style={{ flex: 1, minWidth: 220 }}><Icon name="search" /><input className="input" placeholder="Search message or field…" value={logSearch} onChange={(e) => setLogSearch(e.target.value)} aria-label="Search logs" /></div>
            <select className="select" value={service} onChange={(e) => setService(e.target.value)} aria-label="Log service"><option value="all">all services</option>{services.map((s) => <option key={s} value={s}>{s}</option>)}</select>
            <select className="select" value={logLevel} onChange={(e) => setLogLevel(e.target.value)} aria-label="Log level"><option value="all">all levels</option><option value="info">info</option><option value="warn">warn</option><option value="error">error</option></select>
            <button className={`btn btn-sm ${logPrevious ? 'btn-primary' : ''}`} onClick={() => setLogPrevious((v) => !v)}>--previous</button>
            <button className={`btn btn-sm ${live ? 'btn-primary' : ''}`} onClick={() => setLive((v) => !v)}><span className={`live-dot ${live ? '' : 'off'}`} /> {live ? 'live' : 'paused'}</button>
            <button className="btn btn-sm" onClick={saveSearch}><Icon name="check" size={12} /> Save</button>
            <button className="btn btn-sm" onClick={() => setAlertOpen(true)}><Icon name="bell" size={12} /> Alert</button>
          </div>
          {savedSearches.length ? <div className="chip-row" style={{ marginBottom: 10 }}>{savedSearches.map((s) => <button key={s.id} className="chip" onClick={() => { setLogSearch(s.query); setLogLevel(s.level); setService(s.service); setLogPrevious(s.previous); }}>{s.query}</button>)}</div> : null}
          <div className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Log volume</h3><span className="unit">by level · 10m bins</span></div><div className="chart-legend"><span><i style={{ background: 'var(--coral)' }} />error</span><span><i style={{ background: 'var(--amber)' }} />warn</span><span><i style={{ background: 'var(--ice)' }} />info</span></div></div>
            <div className="panel-body"><LogHistogram bins={bins} /></div>
          </div>
          <section className="panel" style={{ marginTop: 12 }}>
            <div className="panel-head"><div className="panel-title"><h3>Log explorer</h3><span className="unit">{logs.length} lines · 7d retention</span></div><span className="status info"><span className="dot" /> {live ? 'streaming' : 'paused'}</span></div>
            <div className="log-table tall" role="region" aria-label="Log entries" tabIndex={0}>
              {logs.map((l) => (
                <div className={`log-line ${l.level}`} key={l.id}>
                  <span className="mono ll-time">{new Date(l.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' })}</span>
                  <span className={`ll-level ${l.level}`}>{l.level.toUpperCase()}</span>
                  <span className="mono ll-pod">{l.service || l.podName}</span>
                  <span className="ll-msg">{l.message}</span>
                  <span className="mono ll-trace">{l.fields?.trace_id || ''}</span>
                </div>
              ))}
              {!logs.length ? <div className="table-empty">No log lines match. Try clearing a filter or switching off --previous.</div> : null}
            </div>
            <div className="panel-body" style={{ borderTop: '1px solid var(--line)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <span className="tiny dim">Retention 7d · ingest 2.1 GB/day · 14% of budget</span>
              <Link href="/ops/recovery" className="panel-link" style={{ marginLeft: 'auto' }}>Backup logs? No. Back up the source.</Link>
            </div>
          </section>
        </>
      ) : null}

      {view === 'traces' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-4">
            <div className="panel-head"><div className="panel-title"><h3>Recent traces</h3><span className="unit">{traces.length}</span></div></div>
            <div className="trace-list">{traces.map((t) => <button key={t.id} className={`trace-list-row ${selectedTrace === t.id || (!selectedTrace && traces[0]?.id === t.id) ? 'active' : ''}`} onClick={() => setSelectedTrace(t.id)}><div><span className={`badge ${t.status === 'error' ? 'coral' : 'lime'}`}>{t.status}</span><b>{t.service}</b></div><span className="mono tiny">{t.duration}ms</span><span className="mono tiny dim">{relTime(t.at, Date.parse(state.clock))}</span></button>)}</div>
          </section>
          <section className="panel col-8">
            <div className="panel-head"><div className="panel-title"><h3>Waterfall</h3><span className="unit">span timing</span></div><span className="badge ghost">{activeTrace?.service}</span></div>
            <div className="panel-body"><TraceWaterfall trace={activeTrace} /></div>
          </section>
        </div>
      ) : null}

      {view === 'slos' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-8">
            <div className="panel-head"><div className="panel-title"><h3>Service SLOs</h3><span className="unit">30d window</span></div></div>
            <div className="table-wrap"><table className="data-table"><thead><tr><th>Service</th><th>Objective</th><th>Current</th><th>Error rate</th><th>p99</th><th>Budget</th><th>Burn</th><th>Status</th></tr></thead><tbody>{state.slos.map((s) => <tr key={s.id}><td className="name">{s.service}</td><td className="mono">{s.objective * 100}%</td><td className={`mono ${s.current < s.objective ? 'status critical' : 'status healthy'}`}>{(s.current * 100).toFixed(2)}%</td><td className="mono">{(s.errorRate * 100).toFixed(2)}%</td><td className="mono">{s.p99}ms</td><td><div className="meter-row"><div className={`meter ${s.budgetMinutes < 60 ? 'danger' : s.budgetMinutes < 180 ? 'warn' : ''}`}><i style={{ width: `${Math.min(100, s.budgetMinutes / 10)}%` }} /></div><span className="num">{s.budgetMinutes}m</span></div></td><td className={`mono ${s.burnRate > 2 ? 'status critical' : 'status neutral'}`}>{s.burnRate.toFixed(1)}x</td><td><span className={`badge ${s.status === 'Healthy' ? 'lime' : 'amber'}`}>{s.status}</span></td></tr>)}</tbody></table></div>
          </section>
          <section className="panel col-4">
            <div className="panel-head"><div className="panel-title"><h3>Worst budget</h3></div></div>
            <div className="panel-body stack">{state.slos.slice().sort((a, b) => a.budgetMinutes - b.budgetMinutes).slice(0, 4).map((s) => <div key={s.id}><div className="spread"><b style={{ fontSize: 12 }}>{s.service}</b><span className="mono tiny">{s.budgetMinutes}m</span></div><div className={`meter ${s.budgetMinutes < 60 ? 'danger' : 'warn'}`} style={{ marginTop: 4 }}><i style={{ width: `${Math.min(100, s.budgetMinutes / 10)}%` }} /></div></div>)}</div>
          </section>
        </div>
      ) : null}

      {view === 'alerts' ? (
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><div className="panel-title"><h3>Alerts</h3><span className="unit">{firing.length} firing</span></div><button className="btn btn-sm" onClick={() => setAlertOpen(true)}><Icon name="plus" size={12} /> Log alert</button></div>
          <div className="alert-list">{state.alerts.map((a) => <div className={`alert-list-row ${a.status}`} key={a.id}><div><span className={`sev sev-${a.severity}`}><span className="dot" />{sevLabel(a.severity)}</span><b>{a.title}</b><span className="mono tiny dim">{a.source} · {a.clusterId} · {relTime(a.startedAt, Date.parse(state.clock))}</span></div><div className="row">{a.status === 'firing' ? <><button className="btn btn-sm" onClick={() => apply({ type: 'ACK_ALERT', id: a.id })} disabled={a.acknowledged}>{a.acknowledged ? 'Acknowledged' : 'Acknowledge'}</button><button className="btn btn-sm btn-ghost" onClick={() => apply({ type: 'SILENCE_ALERT', id: a.id, minutes: 60 })}>Silence 1h</button></> : <span className="badge lime">resolved</span>}{a.incidentId ? <Link href={`/ops/incidents/${a.incidentId}`} className="btn btn-sm btn-ghost">Incident <Icon name="arrowRight" size={12} /></Link> : null}</div></div>)}</div>
        </div>
      ) : null}

      {alertOpen ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setAlertOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Create log alert"><div className="modal-head"><div><span className="eyebrow">Log-based alert</span><h2>Page a human on purpose.</h2></div><span className="badge amber">new rule</span></div><form onSubmit={createAlert}><div className="modal-body stack"><div className="field"><label>Rule name</label><input className="input" value={alertForm.title} onChange={(e) => setAlertForm({ ...alertForm, title: e.target.value })} placeholder="checkout 5xx spike" required /></div><div className="field"><label>Query</label><input className="input mono" value={alertForm.query} onChange={(e) => setAlertForm({ ...alertForm, query: e.target.value })} /></div><div className="field"><label>Severity</label><select className="select" value={alertForm.severity} onChange={(e) => setAlertForm({ ...alertForm, severity: Number(e.target.value) })}><option value="2">SEV2</option><option value="3">SEV3</option><option value="4">SEV4</option></select></div><div className="callout">The rule is evaluated against the simulated log stream. It is intentionally simple: this is a lab, not a Loki replacement.</div></div><div className="modal-foot"><button type="button" className="btn" onClick={() => setAlertOpen(false)}>Cancel</button><button className="btn btn-primary" type="submit">Create alert</button></div></form></div>
        </div>
      ) : null}
    </div>
  );
}

'use client';

import { useMemo, useState } from 'react';

const W = 640;
const M = { l: 42, r: 12, t: 12, b: 24 };

function fmtTime(t) {
  return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
}

function pathFor(data, minT, maxT, maxV, height) {
  const innerW = W - M.l - M.r;
  const innerH = height - M.t - M.b;
  return data
    .map((d, i) => {
      const x = M.l + ((d.t - minT) / Math.max(1, maxT - minT)) * innerW;
      const y = M.t + innerH - (d.v / Math.max(0.0001, maxV)) * innerH;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');
}

export function TimeSeries({ series = [], height = 180, unit = '', max, format = (v) => (v >= 100 ? Math.round(v) : v.toFixed(2)), annotations = [], threshold, ariaLabel = 'Time series chart' }) {
  const [hover, setHover] = useState(null);
  const [hidden, setHidden] = useState([]);
  const visible = series.filter((s) => !hidden.includes(s.id || s.label));
  const all = visible.flatMap((s) => s.data || []);
  if (!all.length) {
    return <div className="chart-empty">No data in this window. Try widening the range.</div>;
  }
  const maxT = Math.max(...all.map((d) => d.t));
  const minT = Math.min(...all.map((d) => d.t));
  const computedMax = max || Math.max(0.0001, ...all.map((d) => d.v)) * 1.18;
  const innerW = W - M.l - M.r;
  const innerH = height - M.t - M.b;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const n = all.length;

  function onMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const raw = (x - M.l) / innerW;
    const idx = Math.max(0, Math.min(n - 1, Math.round(raw * (n - 1))));
    setHover({ idx, x: M.l + (idx / Math.max(1, n - 1)) * innerW });
  }

  return (
    <div className="chart-box">
      <svg className="chart-svg" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => {
          const y = M.t + innerH - t * innerH;
          return (
            <g key={t}>
              <line x1={M.l} x2={W - M.r} y1={y} y2={y} className="grid-line" />
              <text x={M.l - 7} y={y + 3} textAnchor="end" className="axis-text">{format(computedMax * t)}{unit ? ` ${unit}` : ''}</text>
            </g>
          );
        })}
        {[0, 0.5, 1].map((t) => {
          const x = M.l + t * innerW;
          return <text key={t} x={x} y={height - 6} textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'} className="axis-text">{fmtTime(minT + t * (maxT - minT))}</text>;
        })}
        {threshold !== undefined ? (
          <g>
            <line x1={M.l} x2={W - M.r} y1={M.t + innerH - (threshold / computedMax) * innerH} y2={M.t + innerH - (threshold / computedMax) * innerH} stroke="var(--amber)" strokeDasharray="3 3" strokeWidth="1" opacity="0.7" />
            <text x={W - M.r} y={M.t + innerH - (threshold / computedMax) * innerH - 4} textAnchor="end" className="axis-text" fill="var(--amber)">threshold {format(threshold)}{unit}</text>
          </g>
        ) : null}
        {visible.map((s) => {
          const color = s.color || 'var(--lime)';
          const line = pathFor(s.data, minT, maxT, computedMax, height);
          const first = s.data[0];
          const last = s.data[s.data.length - 1];
          const area = `${line} L${M.l + innerW},${M.t + innerH} L${M.l},${M.t + innerH} Z`;
          return (
            <g key={s.id || s.label}>
              <path d={area} fill={color} opacity="0.055" />
              <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
              {hover ? (() => {
                const d = s.data[hover.idx];
                if (!d) return null;
                const x = M.l + ((d.t - minT) / Math.max(1, maxT - minT)) * innerW;
                const y = M.t + innerH - (d.v / computedMax) * innerH;
                return <circle cx={x} cy={y} r="2.5" fill={color} stroke="var(--bg)" strokeWidth="1" />;
              })() : null}
              <title>{s.label}</title>
              {first && last ? null : null}
            </g>
          );
        })}
        {hover ? <line x1={hover.x} x2={hover.x} y1={M.t} y2={M.t + innerH} stroke="var(--ink-3)" strokeDasharray="2 3" strokeWidth="1" opacity="0.65" /> : null}
        {annotations.map((a, i) => {
          const x = M.l + ((a.t - minT) / Math.max(1, maxT - minT)) * innerW;
          if (x < M.l || x > W - M.r) return null;
          return (
            <g key={i}>
              <line x1={x} x2={x} y1={M.t} y2={M.t + innerH} stroke={a.type === 'incident' ? 'var(--coral)' : a.type === 'restore' ? 'var(--ice)' : 'var(--lime)'} strokeWidth="1" opacity="0.35" />
              <rect x={x - 2.5} y={M.t - 2} width="5" height="5" transform={`rotate(45 ${x} ${M.t + 0.5})`} fill={a.type === 'incident' ? 'var(--coral)' : a.type === 'restore' ? 'var(--ice)' : 'var(--lime)'} />
            </g>
          );
        })}
      </svg>
      <div className="chart-legend" style={{ padding: '0 8px 4px' }}>
        {series.map((s) => (
          <button key={s.id || s.label} type="button" onClick={() => setHidden((h) => (h.includes(s.id || s.label) ? h.filter((x) => x !== (s.id || s.label)) : [...h, s.id || s.label]))} className={`legend-btn ${hidden.includes(s.id || s.label) ? 'off' : ''}`}>
            <i style={{ background: s.color || 'var(--lime)' }} /> {s.label}
          </button>
        ))}
      </div>
      {hover ? (() => {
        const d = all[hover.idx];
        return (
          <div className="chart-tooltip" style={{ left: `${(hover.x / W) * 100}%`, top: 8 }}>
            <b>{fmtTime(d.t)} UTC</b>
            {series.map((s) => {
              const point = s.data?.[hover.idx];
              return point ? <div className="tt-row" key={s.id || s.label}><span>{s.label}</span><span className="num" style={{ color: s.color }}>{format(point.v)}{unit}</span></div> : null;
            })}
          </div>
        );
      })() : null}
    </div>
  );
}

export function Sparkline({ data = [], color = 'var(--lime)', height = 30, width = 120, fill = true }) {
  if (!data.length) return <div style={{ height, width }} />;
  const max = Math.max(...data.map((d) => d.v), 0.0001);
  const min = Math.min(...data.map((d) => d.v));
  const pts = data.map((d, i) => {
    const x = (i / Math.max(1, data.length - 1)) * width;
    const y = height - ((d.v - min) / Math.max(0.0001, max - min)) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const path = `M${pts.join(' L')}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="sparkline" aria-hidden="true">
      {fill ? <path d={`${path} L${width},${height} L0,${height} Z`} fill={color} opacity="0.08" /> : null}
      <path d={path} fill="none" stroke={color} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Bars({ data = [], height = 150, unit = '', ariaLabel = 'Bar chart', format = (v) => v }) {
  const max = Math.max(...data.map((d) => d.value), 0.0001);
  return (
    <div className="bars-chart" role="img" aria-label={ariaLabel}>
      {data.map((d) => (
        <div className="bar-col" key={d.label}>
          <div className="bar-value">{format(d.value)}{unit}</div>
          <div className="bar-track"><div className="bar-fill" style={{ height: `${Math.max(2, (d.value / max) * height)}px`, background: d.color || 'var(--lime)' }} /></div>
          <div className="bar-label" title={d.label}>{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export function StackedBars({ series = [], height = 120, labels = [] }) {
  const totals = labels.map((_, i) => series.reduce((a, s) => a + (s.data[i] || 0), 0));
  const max = Math.max(...totals, 1);
  return (
    <div className="stacked-bars" role="img" aria-label="Stacked bar chart">
      {labels.map((label, i) => (
        <div className="stacked-col" key={label}>
          <div className="stacked-bar">
            {series.map((s) => (
              <div key={s.label} style={{ height: `${((s.data[i] || 0) / max) * height}px`, background: s.color }} title={`${s.label}: ${s.data[i] || 0}`} />
            ))}
          </div>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

export function Donut({ data = [], size = 140, center = null, ariaLabel = 'Donut chart' }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  let offset = 0;
  const r = 45;
  const c = 2 * Math.PI * r;
  return (
    <div className="donut-wrap" role="img" aria-label={ariaLabel}>
      <svg viewBox="0 0 120 120" width={size} height={size}>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--line)" strokeWidth="11" />
        {data.map((d) => {
          const len = (d.value / total) * c;
          const seg = <circle key={d.id} cx="60" cy="60" r={r} fill="none" stroke={d.color} strokeWidth="11" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />;
          offset += len;
          return seg;
        })}
      </svg>
      <div className="donut-center">{center || <><b>{total}</b><span>pods</span></>}</div>
    </div>
  );
}

export function Gauge({ value = 0, label = '', unit = '%', color = 'var(--lime)', size = 120, target }) {
  const v = Math.max(0, Math.min(1, value));
  const radius = 42;
  const circumference = Math.PI * radius;
  const clamped = v;
  return (
    <div className="gauge" role="img" aria-label={`${label}: ${(v * 100).toFixed(0)}${unit}`}>
      <svg viewBox="0 0 120 72" width={size} height={size * 0.6}>
        <path d="M 18 60 A 42 42 0 0 1 102 60" fill="none" stroke="var(--line)" strokeWidth="9" strokeLinecap="round" />
        <path d="M 18 60 A 42 42 0 0 1 102 60" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${circumference * clamped} ${circumference}`} />
        {target !== undefined ? <circle cx={60 + 42 * Math.cos(Math.PI - target * Math.PI)} cy={60 - 42 * Math.sin(target * Math.PI)} r="2.5" fill="var(--ink)" /> : null}
      </svg>
      <div className="gauge-value">{Math.round(v * 100)}<small>{unit}</small></div>
      <div className="gauge-label">{label}</div>
    </div>
  );
}

export function Heatmap({ rows = [], columns = [], onCellClick, ariaLabel = 'Heatmap' }) {
  return (
    <div className="heatmap" style={{ '--cols': columns.length }} role="group" aria-label={ariaLabel}>
      <div className="heatmap-head">
        <span />
        {columns.map((c) => <span key={c}>{c}</span>)}
      </div>
      {rows.map((r) => (
        <div className="heatmap-row" key={r.id}>
          <span className="heatmap-label" title={r.label}>{r.label}</span>
          {r.cells.map((cell, i) => (
            <button key={i} className={`heatmap-cell ${cell.status || ''}`} onClick={() => onCellClick?.(r, cell)} title={cell.title || `${r.label} / ${columns[i]}: ${cell.label || cell.value}`} aria-label={`${r.label} ${columns[i]}: ${cell.label || cell.value}`}>
              {cell.label || ''}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Timeline({ events = [], height = 86 }) {
  if (!events.length) return <div className="chart-empty">No events in this window.</div>;
  return (
    <div className="timeline" style={{ height }}>
      <div className="timeline-line" />
      {events.map((e, i) => (
        <div className="timeline-event" key={e.id || i} style={{ left: `${(i / Math.max(1, events.length - 1)) * 100}%` }}>
          <span className={`timeline-dot ${e.type || 'info'}`} />
          <span className="timeline-time">{e.time}</span>
          <span className="timeline-label">{e.label}</span>
        </div>
      ))}
    </div>
  );
}

export function TraceWaterfall({ trace }) {
  if (!trace) return <div className="empty small">No trace selected.</div>;
  const total = Math.max(...trace.spans.map((s) => s.start + s.duration), 1);
  return (
    <div className="trace">
      <div className="trace-head">
        <span className="mono tiny">{trace.id}</span>
        <span className={`badge ${trace.status === 'error' ? 'coral' : 'lime'}`}>{trace.status}</span>
        <span className="tiny dim">{trace.duration}ms</span>
      </div>
      {trace.spans.map((s) => (
        <div className="trace-row" key={s.id}>
          <span className="trace-op" style={{ paddingLeft: 8 + s.depth * 14 }}>{s.operation}</span>
          <span className="trace-service mono tiny">{s.service}</span>
          <div className="trace-track">
            <div className={`trace-span ${s.status}`} style={{ left: `${(s.start / total) * 100}%`, width: `${Math.max(2, (s.duration / total) * 100)}%` }}>
              <span>{s.duration}ms</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Topology({ graph, onNodeClick }) {
  const width = 700;
  const height = 260;
  const byId = Object.fromEntries(graph.nodes.map((n) => [n.id, n]));
  return (
    <div className="topology-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Cluster topology">
        {graph.edges.map((e, i) => {
          const a = byId[e.from];
          const b = byId[e.to];
          if (!a || !b) return null;
          return <path key={i} d={`M${a.x},${a.y + 16} C${a.x},${a.y + 50} ${b.x},${b.y - 50} ${b.x},${b.y - 16}`} fill="none" stroke="var(--line-2)" strokeWidth="1" strokeDasharray="2 3" />;
        })}
        {graph.nodes.map((n) => (
          <g key={n.id} onClick={() => onNodeClick?.(n)} style={{ cursor: onNodeClick ? 'pointer' : 'default' }}>
            <rect x={n.x - 28} y={n.y - 15} width="56" height="30" rx="2" fill="var(--panel-2)" stroke={n.status === 'Critical' ? 'var(--coral)' : n.status === 'Degraded' ? 'var(--amber)' : 'var(--line-2)'} />
            <circle cx={n.x - 20} cy={n.y - 7} r="2.2" fill={n.status === 'Critical' ? 'var(--coral)' : n.status === 'Degraded' ? 'var(--amber)' : 'var(--lime)'} />
            <text x={n.x} y={n.y + 3} textAnchor="middle" className="topology-label">{n.label.length > 11 ? `${n.label.slice(0, 10)}…` : n.label}</text>
            <text x={n.x} y={n.y + 24} textAnchor="middle" className="axis-text">{n.sub}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function NodeMatrix({ nodes = [], pods = [], onNodeClick }) {
  return (
    <div className="node-matrix" role="img" aria-label="Node and pod matrix">
      {nodes.map((n) => {
        const nodePods = pods.filter((p) => p.nodeId === n.id);
        return (
          <button key={n.id} className="node-row" onClick={() => onNodeClick?.(n)}>
            <span className="node-name mono" title={n.name}>{n.name.split('.')[0]}</span>
            <span className={`status ${n.status === 'Ready' ? 'healthy' : 'critical'}`}><span className="dot" />{n.status}</span>
            <span className="node-pod-cells">
              {nodePods.slice(0, 22).map((p) => <i key={p.id} className={p.ready ? 'ready' : p.status === 'Evicted' ? 'evicted' : 'bad'} title={`${p.name} · ${p.status}`} />)}
              {nodePods.length > 22 ? <em>+{nodePods.length - 22}</em> : null}
            </span>
            <span className="mono tiny dim">{nodePods.length} pods</span>
          </button>
        );
      })}
    </div>
  );
}

export function LogHistogram({ bins = [] }) {
  const max = Math.max(...bins.map((b) => b.error + b.warn + b.info), 1);
  return (
    <div className="log-histogram" role="img" aria-label="Log volume histogram">
      {bins.map((b, i) => (
        <div className="log-bin" key={i} title={`${b.label}: ${b.error} error / ${b.warn} warn / ${b.info} info`}>
          <span className="lb error" style={{ height: `${(b.error / max) * 56}px` }} />
          <span className="lb warn" style={{ height: `${(b.warn / max) * 56}px` }} />
          <span className="lb info" style={{ height: `${(b.info / max) * 56}px` }} />
        </div>
      ))}
    </div>
  );
}

export function CoverageMatrix({ matrix = [], onCell }) {
  return (
    <div className="coverage" role="group" aria-label="Backup coverage matrix">
      <div className="coverage-head">
        <span />
        {['etcd', 'PVC', 'registry', 'config'].map((h) => <span key={h}>{h}</span>)}
      </div>
      {matrix.map((row) => (
        <div className="coverage-row" key={row.clusterId}>
          <span className="mono">{row.clusterId}</span>
          {row.cells.map((cell) => (
            <button key={cell.dataClass} className={`coverage-cell ${cell.status.toLowerCase()}`} onClick={() => onCell?.(row, cell)} title={`${row.clusterId} / ${cell.dataClass}: ${cell.status}, ${cell.ageH.toFixed(1)}h old`}>
              <b>{cell.status === 'Healthy' ? 'OK' : cell.status === 'Warning' ? 'WARN' : cell.status === 'Stale' ? 'STALE' : cell.status === 'Missing' ? '—' : cell.status}</b>
              <span>{cell.ageH < 100 ? `${cell.ageH.toFixed(0)}h` : '—'}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

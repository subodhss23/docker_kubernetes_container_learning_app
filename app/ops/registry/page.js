'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { shortDigest, relTime, fmtBytes } from '@/lib/format';

export default function RegistryPage() {
  const { state, toast, apply } = useSim();
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('all');
  const [selected, setSelected] = useState(null);
  const images = useMemo(() => state.images.filter((i) => {
    if (severity !== 'all' && i.severity !== severity) return false;
    if (query && !`${i.repo} ${i.tag} ${i.team} ${i.scanStatus}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }), [state.images, query, severity]);
  const selectedImage = selected ? state.images.find((i) => i.id === selected) : null;
  const counts = ['critical', 'high', 'medium', 'low', 'clean'].map((s) => ({ s, n: state.images.filter((i) => i.severity === s).length }));

  function copy(text) {
    navigator.clipboard?.writeText(text);
    toast({ title: 'Digest copied', message: text, type: 'info' });
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Supply chain / registry</span>
          <h1>Registry</h1>
          <div className="sub">Tags are pointers. Digests are identity. Layers, scans, and the image that is about to ruin your afternoon.</div>
        </div>
        <div className="head-actions">
          <div className="stat-inline"><b>{state.images.length}</b><span>images</span></div>
          <div className="stat-inline"><b>{state.images.reduce((a, i) => a + i.findings.length, 0)}</b><span>findings</span></div>
          <Link href="/ops/deploy" className="btn btn-primary">Deploy registry image <Icon name="arrowRight" size={14} /></Link>
        </div>
      </div>

      <div className="severity-strip">
        {counts.map((c) => <button key={c.s} className={`severity-cell ${c.s}`} data-active={severity === c.s} onClick={() => setSeverity(severity === c.s ? 'all' : c.s)}><b>{c.n}</b><span>{c.s}</span></button>)}
        <div className="search-input" style={{ flex: 1, minWidth: 220 }}><Icon name="search" /><input className="input" placeholder="Search repo, tag, team…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search images" /></div>
      </div>

      <div className="panel">
        <div className="panel-head"><div className="panel-title"><h3>Repositories</h3><span className="unit">{images.length} images</span></div><span className="status neutral"><span className="dot" /> immutable digests</span></div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Repository</th><th>Tag</th><th>Digest</th><th>Size</th><th>Layers</th><th>Scan</th><th>Pulled</th><th>Pushed</th><th /></tr></thead>
            <tbody>{images.map((img) => (
              <tr key={img.id}>
                <td><button className="link-btn name" onClick={() => setSelected(img.id)}>{img.repo}</button><span className="sub">{img.team}</span></td>
                <td className="mono">{img.tag}</td>
                <td><span className="mono tiny">{shortDigest(img.digest)}</span><button className="copy-btn" onClick={() => copy(img.digest)} aria-label="Copy digest"><Icon name="copy" size={12} /></button></td>
                <td className="mono">{fmtBytes(img.size)}</td>
                <td className="mono">{img.layers.length}</td>
                <td><span className={`badge ${img.severity === 'critical' ? 'coral' : img.severity === 'high' ? 'coral' : img.severity === 'medium' ? 'amber' : img.severity === 'clean' ? 'lime' : 'ghost'}`}>{img.scanStatus}</span></td>
                <td className="mono">{img.pulled}</td>
                <td className="mono">{relTime(img.builtAt, Date.parse(state.clock))}</td>
                <td><button className="btn btn-sm btn-ghost" onClick={() => setSelected(img.id)}>Inspect</button></td>
              </tr>
            ))}
            {!images.length ? <tr><td colSpan="9"><div className="table-empty">No images match those filters. Clear the severity or search and try again.</div></td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>

      {selectedImage ? (
        <>
          <div className="drawer-overlay" onClick={() => setSelected(null)} />
          <aside className="drawer" aria-label="Image detail">
            <div className="drawer-head"><div><span className="eyebrow">Image</span><h2 style={{ fontSize: 18 }}>{selectedImage.repo}:{selectedImage.tag}</h2></div><button className="icon-btn" onClick={() => setSelected(null)} aria-label="Close"><Icon name="x" /></button></div>
            <div className="drawer-body stack">
              <div className="row"><span className={`badge ${selectedImage.severity === 'critical' ? 'coral' : selectedImage.severity === 'high' ? 'coral' : selectedImage.severity === 'clean' ? 'lime' : 'amber'}`}>{selectedImage.scanStatus}</span><span className="badge ghost">{selectedImage.team}</span></div>
              <dl className="kv"><dt>digest</dt><dd className="mono" style={{ fontSize: 10 }}>{selectedImage.digest}</dd><dt>size</dt><dd>{fmtBytes(selectedImage.size)}</dd><dt>layers</dt><dd>{selectedImage.layers.length}</dd><dt>pushed</dt><dd>{relTime(selectedImage.builtAt, Date.parse(state.clock))}</dd><dt>pulls</dt><dd>{selectedImage.pulled}</dd></dl>
              <div>
                <span className="mono-label">Layers</span>
                <div className="layer-stack">{selectedImage.layers.map((l, i) => <div className="layer" key={i}><span className="mono">{i + 1}</span><code>{l.instruction}</code><em>{fmtBytes(l.size)}</em></div>)}</div>
              </div>
              <div>
                <span className="mono-label">Findings</span>
                {selectedImage.findings.length ? selectedImage.findings.map((f) => <div className="finding" key={f.id}><div><span className={`badge ${f.severity === 'Critical' ? 'coral' : 'amber'}`}>{f.severity}</span><b>{f.id}</b></div><p>{f.title}</p><span className="mono tiny">{f.package} {f.installed} → {f.fixed}</span></div>) : <div className="callout">No known findings in this scan. That means no known findings, not safe.</div>}
              </div>
              <div className="callout warn">This is a simulated registry. Deploying a digest does not pull real bytes. The scan is deterministic for the lab.</div>
              <div className="row"><button className="btn btn-primary" onClick={() => { navigator.clipboard?.writeText(selectedImage.digest); toast({ title: 'Digest copied', message: 'Use a digest, not a tag, if you want to argue about what ran.', type: 'info' }); }}>Copy digest</button><Link href="/ops/deploy" className="btn">Deploy</Link></div>
            </div>
          </aside>
        </>
      ) : null}
    </div>
  );
}

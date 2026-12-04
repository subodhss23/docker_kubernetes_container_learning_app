'use client';

import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Terminal from '@/components/terminal/Terminal';
import Icon from '@/components/ui/Icon';

const CHEATS = [
  ['kubectl get pods -A', 'see every pod, all namespaces'],
  ['kubectl describe pod <name> -n checkout', 'conditions, exit code, probes, events'],
  ['kubectl logs deploy/checkout-api -n checkout --previous', 'the crash before the crash'],
  ['kubectl rollout history deploy/checkout-api -n checkout', 'revisions and change causes'],
  ['kubectl rollout undo deploy/checkout-api -n checkout --to-revision=3', 'roll back with evidence'],
  ['vela backup list', 'restore points that actually exist'],
  ['vela dr drill', 'run a recovery drill'],
];

export default function TerminalPage() {
  const { state, apply } = useSim();
  return (
    <div className="page terminal-page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Workbench / simulated shell</span>
          <h1>Terminal</h1>
          <div className="sub">The same state as the dashboards. Type <span className="mono">help</span>. Press Tab. Run <span className="mono">kubectl logs --previous</span> when a pod is crashlooping. No host execution, ever.</div>
        </div>
        <div className="head-actions">
          <select className="select" style={{ width: 160 }} value={state.activeClusterId} onChange={(e) => apply({ type: 'SET_CLUSTER', clusterId: e.target.value })} aria-label="Terminal cluster context">
            {state.clusters.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}
          </select>
          <Link href="/ops/incidents" className="btn">Open incidents <Icon name="arrowRight" size={14} /></Link>
        </div>
      </div>
      <div className="terminal-layout">
        <div className="terminal-main">
          <Terminal initialContext={{ clusterId: state.activeClusterId, namespace: 'default' }} height="calc(100vh - 300px)" />
        </div>
        <aside className="terminal-rail">
          <div className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Context</h3></div></div>
            <div className="panel-body">
              <div className="posture-line"><span>cluster</span><b>{state.activeClusterId}</b></div>
              <div className="posture-line"><span>tick</span><b>{state.tick}</b></div>
              <div className="posture-line"><span>paused</span><b>{state.paused ? 'yes' : 'no'}</b></div>
              <div className="posture-line"><span>nodes</span><b>{state.nodes.filter((n) => n.clusterId === state.activeClusterId).length}</b></div>
              <div className="posture-line"><span>pods</span><b>{state.pods.filter((p) => p.clusterId === state.activeClusterId).length}</b></div>
            </div>
          </div>
          <div className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Try this</h3></div></div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {CHEATS.map(([cmd, why]) => (
                <div key={cmd} className="cheat">
                  <code>{cmd}</code>
                  <span>{why}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="callout warn">
            <b>Safety rail.</b> The shell is a deterministic interpreter. It cannot run a command on your machine, read files outside the virtual FS, or reach the network. Destructive commands still ask for the same care they would in real life.
          </div>
        </aside>
      </div>
    </div>
  );
}

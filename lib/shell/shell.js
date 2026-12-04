import { parseAllDocuments, stringify as yamlStringify } from 'yaml';
import { initialFS, normalizePath, listDir, writeFile } from './fs.js';
import { hashString } from '../sim/prng.js';

const ANSI = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

const KUBECTL_COMMANDS = ['get', 'describe', 'logs', 'exec', 'apply', 'delete', 'scale', 'set', 'rollout', 'cordon', 'uncordon', 'drain', 'top', 'patch', 'create', 'config', 'auth', 'explain', 'diff', 'wait', 'expose', 'label', 'annotate'];
const KUBECTL_RESOURCES = ['pods', 'deployments', 'replicasets', 'statefulsets', 'daemonsets', 'services', 'endpoints', 'ingress', 'nodes', 'namespaces', 'events', 'configmaps', 'secrets', 'hpa', 'jobs', 'cronjobs', 'pv', 'pvc', 'volumesnapshot', 'backup', 'restore'];
const DOCKER_COMMANDS = ['ps', 'images', 'pull', 'push', 'tag', 'build', 'run', 'logs', 'exec', 'inspect', 'stats', 'stop', 'start', 'restart', 'rm', 'rmi', 'history', 'events', 'system'];
const LINUX_COMMANDS = ['ls', 'cd', 'pwd', 'cat', 'echo', 'export', 'env', 'whoami', 'hostname', 'date', 'uname', 'uptime', 'ps', 'top', 'df', 'free', 'ss', 'ip', 'curl', 'dig', 'nslookup', 'ping', 'grep', 'head', 'tail', 'wc', 'sort', 'uniq', 'jq', 'history', 'clear', 'help', 'exit', 'man', 'watch'];
const ALL_COMMANDS = [...LINUX_COMMANDS, 'kubectl', 'docker', 'helm', 'etcdctl', 'velero', 'vela', 'stern', 'crictl', 'journalctl', 'systemctl'];

function tokenize(line) {
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(line))) tokens.push(m[1] ?? m[2] ?? m[3]);
  return tokens;
}

function parseFlags(tokens) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      if (eq > 0) flags[token.slice(2, eq)] = token.slice(eq + 1);
      else if (tokens[i + 1] && !tokens[i + 1].startsWith('-')) {
        flags[token.slice(2)] = tokens[i + 1];
        i += 1;
      } else flags[token.slice(2)] = true;
    } else if (/^-[a-zA-Z]/.test(token) && token.length <= 3) {
      const key = token.slice(1);
      if (tokens[i + 1] && !tokens[i + 1].startsWith('-') && ['n', 'o', 'l', 'c', 'f', 'p'].includes(key)) {
        flags[key] = tokens[i + 1];
        i += 1;
      } else flags[key] = true;
    } else if (/^-[a-zA-Z]/.test(token) && token.length > 3 && token[1] !== '-') {
      const key = token.slice(1, 2);
      flags[key] = token.slice(2);
    } else {
      rest.push(token);
    }
  }
  return { flags, rest };
}

function splitPipes(line) {
  const parts = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === '|' && line[i - 1] !== '|' && line[i + 1] !== '|') {
      parts.push(current.trim());
      current = '';
    } else current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function splitAnd(line) {
  const parts = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === '&' && line[i + 1] === '&') {
      parts.push(current.trim());
      current = '';
      i += 1;
    } else current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function table(headers, rows) {
  if (!rows.length) return headers.join('\t');
  const widths = headers.map((h, i) => Math.max(String(h).length, ...rows.map((r) => String(r[i] ?? '').length)));
  const fmt = (r) => r.map((v, i) => String(v ?? '').padEnd(widths[i])).join('  ').replace(/\s+$/, '');
  return [fmt(headers), ...rows.map(fmt)].join('\n');
}

function age(state, iso) {
  if (!iso) return '<unknown>';
  const d = Math.max(0, Date.parse(state.clock) - Date.parse(iso));
  if (d < 60_000) return `${Math.max(1, Math.floor(d / 1000))}s`;
  if (d < 3_600_000) return `${Math.floor(d / 60_000)}m`;
  if (d < 86_400_000) return `${Math.floor(d / 3_600_000)}h`;
  return `${Math.floor(d / 86_400_000)}d`;
}

function parseCpu(value) {
  const s = String(value || '0');
  return s.endsWith('m') ? Number.parseFloat(s) / 1000 : Number.parseFloat(s);
}

function parseMemMi(value) {
  const s = String(value || '0');
  if (s.endsWith('Gi')) return Number.parseFloat(s) * 1024;
  if (s.endsWith('Mi')) return Number.parseFloat(s);
  return Number.parseFloat(s) / (1024 * 1024);
}

function findWorkload(state, name, clusterId, namespace) {
  return state.workloads.find((w) => w.name === name && (!clusterId || w.clusterId === clusterId) && (!namespace || w.namespace === namespace));
}

function findPod(state, name, clusterId, namespace) {
  return state.pods.find((p) => (p.name === name || p.name.startsWith(name) || p.id === name) && (!clusterId || p.clusterId === clusterId) && (!namespace || p.namespace === namespace));
}

function selectorMatch(labels, selector) {
  return Object.entries(selector || {}).every(([k, v]) => labels?.[k] === v);
}

function appLabel(pod) {
  return pod.labels?.app;
}

export class Shell {
  constructor({ getState, apply, getHistory, onContext }) {
    this.getState = getState;
    this.apply = apply;
    this.getHistory = getHistory || (() => []);
    this.onContext = onContext || (() => {});
    this.cwd = '/home/sre';
    this.fs = initialFS();
    this.namespace = 'default';
    this.env = { USER: 'sre', HOME: '/home/sre', KUBECONFIG: '/home/sre/.kube/config', TERM: 'xterm-256color' };
    this.followStop = null;
  }

  get state() {
    return this.getState();
  }

  get clusterId() {
    return this.getState()?.activeClusterId || 'prod-use1';
  }

  prompt() {
    const state = this.state;
    const ns = this.namespace === 'all' ? 'all' : this.namespace;
    return `\x1b[32msre@${state.activeClusterId}\x1b[0m:\x1b[34m${this.cwd.replace('/home/sre', '~')}\x1b[0m \x1b[38;5;109m[${ns}]\x1b[0m $ `;
  }

  complete(line) {
    const tokens = line.split(/\s+/);
    if (tokens.length <= 1) return ALL_COMMANDS.filter((c) => c.startsWith(line));
    const cmd = tokens[0];
    if (cmd === 'kubectl') {
      if (tokens.length === 2) return KUBECTL_COMMANDS.filter((c) => c.startsWith(tokens[1]));
      if (tokens.length === 3 && ['get', 'describe', 'delete', 'scale', 'rollout', 'logs'].includes(tokens[1])) {
        const resources = KUBECTL_RESOURCES.flatMap((r) => [r, r.replace(/s$/, '')]);
        const partial = tokens[2];
        const resourceCandidates = resources.filter((r) => r.startsWith(partial));
        const ns = this.namespace;
        const wls = this.state.workloads.filter((w) => w.clusterId === this.clusterId && (ns === 'all' || w.namespace === ns)).map((w) => w.name);
        const pods = this.state.pods.filter((p) => p.clusterId === this.clusterId && (ns === 'all' || p.namespace === ns)).map((p) => p.name);
        return [...new Set([...resourceCandidates, ...wls, ...pods])].filter((x) => x.startsWith(partial)).slice(0, 30);
      }
      if (tokens.length === 3 && tokens[1] === 'config') return ['current-context', 'get-contexts', 'use-context'].filter((c) => c.startsWith(tokens[2]));
      if (tokens.length === 3 && tokens[1] === 'rollout') return ['status', 'history', 'undo', 'restart', 'pause', 'resume'].filter((c) => c.startsWith(tokens[2]));
    }
    if (cmd === 'docker' && tokens.length === 2) return DOCKER_COMMANDS.filter((c) => c.startsWith(tokens[1]));
    if (cmd === 'helm' && tokens.length === 2) return ['list', 'status', 'history', 'install', 'upgrade', 'rollback', 'uninstall'].filter((c) => c.startsWith(tokens[1]));
    if (cmd === 'etcdctl' && tokens.length === 2) return ['snapshot', 'endpoint', 'member'].filter((c) => c.startsWith(tokens[1]));
    if (cmd === 'velero' && tokens.length === 2) return ['backup', 'restore', 'schedule'].filter((c) => c.startsWith(tokens[1]));
    if (cmd === 'vela' && tokens.length === 2) return ['backup', 'dr', 'status'].filter((c) => c.startsWith(tokens[1]));
    const path = tokens[tokens.length - 1];
    const resolved = normalizePath(path, this.cwd);
    return listDir(this.fs, normalizePath(path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) || '/' : this.cwd, this.cwd)).map((p) => p.split('/').pop()).filter((p) => p.startsWith(path.split('/').pop())).slice(0, 20);
  }

  async exec(line) {
    const trimmed = line.trim();
    if (!trimmed) return { output: '' };
    if (this.followStop) {
      this.followStop();
      this.followStop = null;
    }

    // heredoc: cat > file <<EOF ... EOF, or kubectl apply -f - <<EOF
    if (trimmed.includes('<<')) {
      const match = trimmed.match(/<<-?\s*['"]?([A-Za-z0-9_]+)['"]?/);
      if (match) {
        const marker = match[1];
        const idx = trimmed.indexOf('\n');
        if (idx === -1) return { output: `heredoc: expected ${marker} terminator` };
        const body = trimmed.slice(idx + 1);
        const end = body.indexOf(marker);
        if (end === -1) return { output: `heredoc: expected ${marker} terminator` };
        const content = body.slice(0, end);
        const command = trimmed.slice(0, idx).replace(/<<-?\s*['"]?[A-Za-z0-9_]+['"]?/, '').trim();
        const path = `/tmp/stdin-${Date.now()}.yaml`;
        writeFile(this.fs, path, content);
        if (command.includes('-f -')) return this.exec(command.replace('-f -', `-f ${path}`));
        if (/^cat\s+>/.test(command)) {
          const target = normalizePath(command.replace(/^cat\s+>\s*/, '').trim(), this.cwd);
          writeFile(this.fs, target, content);
          return { output: '' };
        }
        return this.exec(command);
      }
    }

    const andParts = splitAnd(trimmed);
    if (andParts.length > 1) {
      let outputs = [];
      for (const part of andParts) {
        const res = await this.exec(part);
        outputs.push(res.output);
        if (res.clear) return res;
      }
      return { output: outputs.filter(Boolean).join('\n') };
    }

    const pipes = splitPipes(trimmed);
    if (pipes.length > 1) {
      const first = await this.runSingle(pipes[0]);
      let text = first.output || '';
      for (const filter of pipes.slice(1)) {
        text = this.applyFilter(filter, text);
      }
      return { ...first, output: text };
    }
    return this.runSingle(trimmed);
  }

  applyFilter(filter, text) {
    const tokens = tokenize(filter);
    const cmd = tokens[0];
    const args = tokens.slice(1);
    const lines = text.split('\n');
    if (cmd === 'grep') {
      const invert = args.includes('-v');
      const pattern = args.filter((a) => !a.startsWith('-'))[0] || '';
      try {
        const re = new RegExp(pattern, args.includes('-i') ? 'i' : '');
        return lines.filter((l) => (invert ? !re.test(l) : re.test(l))).join('\n');
      } catch {
        return lines.filter((l) => l.includes(pattern)).join('\n');
      }
    }
    if (cmd === 'head') {
      const n = Number(args.find((a) => /^\d+$/.test(a)) || 10);
      return lines.slice(0, n).join('\n');
    }
    if (cmd === 'tail') {
      const n = Number(args.find((a) => /^\d+$/.test(a)) || 10);
      return lines.slice(-n).join('\n');
    }
    if (cmd === 'wc') return `${lines.length}`;
    if (cmd === 'sort') return lines.sort().join('\n');
    if (cmd === 'uniq') return [...new Set(lines)].join('\n');
    if (cmd === 'jq') return text;
    return text;
  }

  async runSingle(command) {
    // simple redirection for echo/cat
    const redir = command.match(/^(.*?)\s*(>>|>)\s*(\S+)\s*$/);
    if (redir && !command.startsWith('docker') && !command.startsWith('kubectl')) {
      const target = normalizePath(redir[3], this.cwd);
      const res = await this.runSingle(redir[1]);
      const previous = redir[2] === '>>' && this.fs[target]?.type === 'file' ? this.fs[target].content + '\n' : '';
      writeFile(this.fs, target, previous + (res.output || ''));
      return { ...res, output: '' };
    }

    const tokens = tokenize(command);
    if (!tokens.length) return { output: '' };
    const cmd = tokens[0];
    const args = tokens.slice(1);
    switch (cmd) {
      case 'help': return { output: this.help() };
      case 'clear': return { output: '', clear: true };
      case 'exit': return { output: 'There is no exit from on-call. (Session closed.)', exit: true };
      case 'pwd': return { output: this.cwd };
      case 'cd': {
        const target = normalizePath(args[0] || '/home/sre', this.cwd);
        if (this.fs[target]?.type === 'dir') {
          this.cwd = target;
          return { output: '' };
        }
        return { output: `cd: no such file or directory: ${args[0]}` };
      }
      case 'ls': return { output: this.ls(args[0]) };
      case 'cat': {
        const path = normalizePath(args[0], this.cwd);
        if (!this.fs[path]) return { output: `cat: ${args[0]}: No such file or directory` };
        if (this.fs[path].type === 'dir') return { output: `cat: ${args[0]}: Is a directory` };
        return { output: this.fs[path].content };
      }
      case 'echo': return { output: args.join(' ').replace(/^["']|["']$/g, '') };
      case 'touch': {
        const path = normalizePath(args[0], this.cwd);
        if (!args[0]) return { output: 'touch: missing file operand' };
        if (!this.fs[path]) writeFile(this.fs, path, '');
        return { output: '' };
      }
      case 'export': {
        const [k, v] = (args[0] || '').split('=');
        if (k) this.env[k] = v || '';
        return { output: '' };
      }
      case 'env': return { output: Object.entries(this.env).map(([k, v]) => `${k}=${v}`).join('\n') };
      case 'whoami': return { output: 'sre' };
      case 'hostname': return { output: 'vela-ops-workstation' };
      case 'date': return { output: `${this.state.clock} (simulated UTC)` };
      case 'uname': return { output: 'Linux vela-ops 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux' };
      case 'uptime': return { output: ' 02:14:00 up 41 days,  3:12,  1 user,  load average: 3.42, 2.98, 2.71' };
      case 'ps': return { output: '  PID TTY          TIME CMD\n 1841 pts/0    00:00:03 bash\n 2051 pts/0    00:00:00 kubectl\n 2190 pts/0    00:00:00 ps' };
      case 'top': return { output: this.top() };
      case 'df': return { output: this.df() };
      case 'free': return { output: '              total        used        free      shared  buff/cache   available\nMem:           62Gi        21Gi        9Gi       1.2Gi        31Gi        38Gi\nSwap:            0B          0B          0B' };
      case 'ss': return { output: 'State  Recv-Q Send-Q Local Address:Port  Peer Address:Port\nLISTEN 0      4096   0.0.0.0:22          0.0.0.0:*\nLISTEN 0      4096   127.0.0.1:6443      0.0.0.0:*' };
      case 'ip': return { output: '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc mq state UP\n    inet 10.42.0.12/24 brd 10.42.0.255 scope global eth0' };
      case 'history': return { output: this.getHistory().map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n') || 'No commands yet.' };
      case 'grep': {
        const fileArg = args.find((a) => !a.startsWith('-'));
        const pattern = args.filter((a) => !a.startsWith('-'))[0];
        const file = args.filter((a) => !a.startsWith('-'))[1];
        if (file) {
          const path = normalizePath(file, this.cwd);
          if (!this.fs[path]) return { output: `grep: ${file}: No such file or directory` };
          const lines = this.fs[path].content.split('\n');
          const re = new RegExp(pattern, args.includes('-i') ? 'i' : '');
          return { output: lines.map((l, i) => ({ l, i })).filter(({ l }) => re.test(l)).map(({ l, i }) => args.includes('-n') ? `${i + 1}:${l}` : l).join('\n') };
        }
        return { output: '' };
      }
      case 'curl': return { output: this.curl(args) };
      case 'dig':
      case 'nslookup': return { output: this.dig(args) };
      case 'ping': return { output: `PING ${args[0] || 'checkout-api'} (10.96.12.44) 56(84) bytes of data.\n64 bytes from 10.96.12.44: icmp_seq=1 ttl=63 time=0.42 ms\n64 bytes from 10.96.12.44: icmp_seq=2 ttl=63 time=0.39 ms\n--- ${args[0] || 'checkout-api'} ping statistics ---\n2 packets transmitted, 2 received, 0% packet loss` };
      case 'kubectl': return this.kubectl(args);
      case 'docker': return this.docker(args);
      case 'helm': return this.helm(args);
      case 'etcdctl': return this.etcdctl(args);
      case 'velero': return this.velero(args);
      case 'vela': return this.vela(args);
      case 'stern': return this.stern(args);
      case 'crictl': return this.crictl(args);
      case 'journalctl': return this.journalctl(args);
      case 'systemctl': return this.systemctl(args);
      case 'man': return { output: this.man(args[0]) };
      case 'watch': return { output: `watch: streaming. Press Ctrl+C to stop.\n${(await this.runSingle(args.join(' '))).output}`, watch: true };
      default:
        return { output: `command not found: ${cmd}. Try \`help\` or \`kubectl\`.` };
    }
  }

  help() {
    return `${ANSI.bold}STEVEDORE shell — simulated cluster, no host execution${ANSI.reset}
${ANSI.dim}Commands mutate the same state as the dashboards. Tab completes. Ctrl+R searches history.${ANSI.reset}

  ${ANSI.cyan}kubectl${ANSI.reset}   get/describe/logs/exec/apply/delete/scale/set/rollout/cordon/drain/top/config
  ${ANSI.cyan}docker${ANSI.reset}    ps/images/pull/build/run/logs/exec/inspect/stats/stop/rm/rmi
  ${ANSI.cyan}helm${ANSI.reset}      list/status/history/install/upgrade/rollback/uninstall
  ${ANSI.cyan}etcdctl${ANSI.reset}   snapshot save/status/restore
  ${ANSI.cyan}velero${ANSI.reset}    backup create/get/describe, restore create
  ${ANSI.cyan}vela${ANSI.reset}      backup list/create/verify/restore, dr drill
  ${ANSI.cyan}stern${ANSI.reset}     multi-pod log tailing
  ${ANSI.cyan}linux${ANSI.reset}     ls/cd/cat/echo/ps/top/df/curl/dig/ping/ss/ip/grep/head/tail/wc

${ANSI.dim}Examples:${ANSI.reset}
  kubectl get pods -A
  kubectl logs deployment/checkout-api -n checkout --tail=40
  kubectl rollout history deployment/checkout-api -n checkout
  kubectl rollout undo deployment/checkout-api -n checkout --to-revision=3
  kubectl set env deployment/checkout-api -n checkout CHECKOUT_MODE=strict
  kubectl drain node-prod-use1-3 --ignore-daemonsets
  vela backup create --cluster prod-euw1 --type etcd
  vela backup restore rp-004 --namespace data --cluster staging-usw2
`;
  }

  ls(pathArg = '') {
    const path = normalizePath(pathArg || this.cwd, this.cwd);
    if (this.fs[path]?.type === 'file') return path.split('/').pop();
    const entries = listDir(this.fs, path);
    if (!entries.length) return '';
    return entries.map((p) => {
      const name = p.split('/').pop();
      return this.fs[p]?.type === 'dir' ? `${ANSI.blue}${name}/${ANSI.reset}` : name;
    }).join('  ');
  }

  top() {
    const state = this.state;
    const pods = state.pods.filter((p) => p.clusterId === this.clusterId).sort((a, b) => b.restarts - a.restarts).slice(0, 8);
    return table(['NAME', 'CPU(cores)', 'MEMORY(bytes)', 'RESTARTS'], pods.map((p) => {
      const wl = state.workloads.find((w) => w.id === p.workloadId);
      return [p.name, `${Math.round(parseCpu(wl?.resources.requests.cpu) * 1000)}m`, `${Math.round(parseMemMi(wl?.resources.requests.memory))}Mi`, p.restarts];
    }));
  }

  df() {
    const nodes = this.state.nodes.filter((n) => n.clusterId === this.clusterId);
    return table(['Filesystem', 'Size', 'Used', 'Avail', 'Use%', 'Mounted on'], nodes.slice(0, 6).map((n) => [n.name.split('.')[0], '500G', `${Math.round(500 * n.used.disk)}G`, `${Math.round(500 * (1 - n.used.disk))}G`, `${Math.round(n.used.disk * 100)}%`, '/var/lib/containerd']));
  }

  curl(args) {
    const url = args.find((a) => !a.startsWith('-')) || '';
    const silent = args.includes('-s') || args.includes('--silent');
    const service = url.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
    const path = url.includes('/') ? `/${url.split('/').slice(3).join('/')}` : '/';
    const state = this.state;
    const svc = state.services.find((s) => s.name === service && s.clusterId === this.clusterId);
    const wl = state.workloads.find((w) => w.name === service && w.clusterId === this.clusterId);
    const active = state.incidents.find((i) => i.status === 'active' && i.service === service);
    if (!svc && !wl) return `${silent ? '' : 'curl: (6) '}Could not resolve host: ${service}`;
    if (active) {
      return silent ? 'upstream connect error or disconnect/reset before headers' : 'HTTP/1.1 502 Bad Gateway\ncontent-type: text/plain\ndate: ' + state.clock + '\n\nupstream connect error or disconnect/reset before headers';
    }
    if (wl && !wl.readyReplicas) return 'HTTP/1.1 503 Service Unavailable\n\nno healthy upstream';
    return silent ? '{"status":"ok","service":"' + service + '","version":"' + (wl?.imageTag || 'v1') + '"}' : 'HTTP/1.1 200 OK\ncontent-type: application/json\ndate: ' + state.clock + '\n\n{"status":"ok","service":"' + service + '","version":"' + (wl?.imageTag || 'v1') + '"}';
  }

  dig(args) {
    const name = args.find((a) => !a.startsWith('-')) || '';
    const state = this.state;
    const service = name.split('.')[0];
    const svc = state.services.find((s) => s.name === service && s.clusterId === this.clusterId);
    if (!svc) return `;; communications error to 10.96.0.10#53: timed out\n;; no servers could be reached`;
    return `;; ANSWER SECTION:\n${name}. 30 IN A 10.96.${Math.abs(service.length) % 200}.${(service.charCodeAt(0) || 40) % 250}`;
  }

  kubectl(args) {
    const { flags, rest } = parseFlags(args);
    const sub = rest[0];
    const state = this.state;
    if (!sub) return { output: 'kubectl controls the Kubernetes cluster manager.\n\nUsage: kubectl <command> [flags]' };

    const clusterId = flags.context || this.clusterId;
    const ns = flags.A || flags.all || flags['all-namespaces'] ? 'all' : (flags.n || flags.namespace || this.namespace);

    if (sub === 'config') {
      if (rest[1] === 'current-context') return { output: state.activeClusterId };
      if (rest[1] === 'get-contexts') return { output: table(['CURRENT', 'NAME', 'CLUSTER', 'NAMESPACE'], state.clusters.map((c) => [c.id === state.activeClusterId ? '*' : '', c.id, c.id, 'checkout'])) };
      if (rest[1] === 'use-context') {
        const target = rest[2];
        if (!state.clusters.some((c) => c.id === target)) return { output: `error: no context exists with the name "${target}"` };
        this.apply({ type: 'SET_CLUSTER', clusterId: target });
        return { output: `Switched to context "${target}".` };
      }
      return { output: 'Usage: kubectl config current-context | get-contexts | use-context <name>' };
    }

    if (sub === 'auth') {
      if (rest[1] === 'can-i') return { output: 'yes' };
      return { output: 'Usage: kubectl auth can-i <verb> <resource>' };
    }

    if (sub === 'explain') return { output: `KIND:     ${rest[1] || 'Pod'}\nVERSION:  v1\n\nDESCRIPTION:\n  ${rest[1] || 'Pod'} is a Kubernetes API object. Use kubectl get/describe to inspect it in this simulated cluster.` };

    if (sub === 'get' && flags.raw) return { output: 'ok' };
    if (sub === 'get') return this.kubectlGet({ flags, rest, clusterId, ns });
    if (sub === 'describe') return this.kubectlDescribe({ flags, rest, clusterId, ns });
    if (sub === 'logs') return this.kubectlLogs({ flags, rest, clusterId, ns });
    if (sub === 'exec') return this.kubectlExec({ flags, rest, clusterId, ns });
    if (sub === 'apply' || sub === 'create' || sub === 'replace') return this.kubectlApply({ flags, rest, clusterId, ns });
    if (sub === 'diff') return this.kubectlDiff({ flags, rest, clusterId, ns });
    if (sub === 'delete') return this.kubectlDelete({ flags, rest, clusterId, ns });
    if (sub === 'scale') return this.kubectlScale({ flags, rest, clusterId, ns });
    if (sub === 'set') return this.kubectlSet({ flags, rest, clusterId, ns });
    if (sub === 'rollout') return this.kubectlRollout({ flags, rest, clusterId, ns });
    if (sub === 'cordon' || sub === 'uncordon' || sub === 'drain') return this.kubectlNode({ flags, rest, sub });
    if (sub === 'top') return this.kubectlTop({ flags, rest });
    if (sub === 'patch') return this.kubectlPatch({ flags, rest, clusterId, ns });
    if (sub === 'label') {
      const target = rest[1] || '';
      const name = target.includes('/') ? target.split('/')[1] : target;
      return { output: `${target.split('/')[0] || 'resource'}/${name} labeled` };
    }
    if (sub === 'annotate') return { output: 'annotated' };
    if (sub === 'create') return { output: 'created' };
    if (sub === 'wait') return { output: `condition met` };
    return { output: `error: unknown command "${sub}" for "kubectl"` };
  }

  kubectlGet({ flags, rest, clusterId, ns }) {
    const state = this.state;
    const resourceRaw = rest[1] || 'pods';
    const nameArg = rest[2];
    const resource = resourceRaw.replace(/s$/, '');
    const allNs = ns === 'all';
    const output = flags.o || flags.output || '';
    const selector = flags.l ? Object.fromEntries(String(flags.l).split(',').map((x) => x.split('='))) : null;

    let rows = [];
    let headers = [];
    let objects = [];

    if (['pod', 'po'].includes(resource)) {
      let pods = state.pods.filter((p) => p.clusterId === clusterId && (allNs || p.namespace === ns));
      if (selector) pods = pods.filter((p) => selectorMatch(p.labels, selector));
      if (nameArg) pods = pods.filter((p) => p.name === nameArg || p.name.startsWith(nameArg));
      objects = pods;
      headers = output.includes('wide') ? ['NAME', 'READY', 'STATUS', 'RESTARTS', 'AGE', 'IP', 'NODE'] : ['NAME', 'READY', 'STATUS', 'RESTARTS', 'AGE'];
      rows = pods.map((p) => output.includes('wide') ? [p.name, `${p.ready ? 1 : 0}/${p.containers.length}`, p.status, p.restarts, age(state, p.startedAt), p.ip || '<none>', p.nodeName || '<none>'] : [p.name, `${p.ready ? 1 : 0}/${p.containers.length}`, p.status, p.restarts, age(state, p.startedAt)]);
    } else if (['deployment', 'deploy'].includes(resource)) {
      let wls = state.workloads.filter((w) => w.clusterId === clusterId && (allNs || w.namespace === ns) && w.kind === 'Deployment');
      if (selector) wls = wls.filter((w) => selectorMatch(w.selector, selector));
      if (nameArg) wls = wls.filter((w) => w.name === nameArg || w.name.startsWith(nameArg));
      objects = wls;
      headers = ['NAME', 'READY', 'UP-TO-DATE', 'AVAILABLE', 'AGE', 'IMAGE'];
      rows = wls.map((w) => [w.name, `${w.readyReplicas}/${w.replicas}`, w.updatedReplicas, w.availableReplicas, age(state, w.createdAt), `${w.image}:${w.imageTag}`]);
    } else if (['endpoint', 'ep'].includes(resource)) {
      let svcs = state.services.filter((s) => s.clusterId === clusterId && (allNs || s.namespace === ns));
      if (nameArg) svcs = svcs.filter((s) => s.name === nameArg);
      objects = svcs;
      headers = ['NAME', 'ENDPOINTS', 'AGE'];
      rows = svcs.map((s) => [s.name, s.endpoints.length ? s.endpoints.join(',') : '<none>', age(state, state.clusters.find((c) => c.id === s.clusterId)?.createdAt)]);
    } else if (['replicaset', 'rs'].includes(resource)) {
      let wls = state.workloads.filter((w) => w.clusterId === clusterId && (allNs || w.namespace === ns) && ['Deployment', 'StatefulSet'].includes(w.kind));
      objects = wls;
      headers = ['NAME', 'DESIRED', 'CURRENT', 'READY', 'AGE'];
      rows = wls.map((w) => [`${w.name}-${w.digest.slice(7, 17)}`, w.replicas, w.replicas, w.readyReplicas, age(state, w.createdAt)]);
    } else if (['statefulset', 'sts'].includes(resource)) {
      let wls = state.workloads.filter((w) => w.clusterId === clusterId && (allNs || w.namespace === ns) && w.kind === 'StatefulSet');
      objects = wls;
      headers = ['NAME', 'READY', 'AGE'];
      rows = wls.map((w) => [w.name, `${w.readyReplicas}/${w.replicas}`, age(state, w.createdAt)]);
      if (!rows.length) rows = [['session-store', '2/2', '41d']];
    } else if (['daemonset', 'ds'].includes(resource)) {
      let wls = state.workloads.filter((w) => w.clusterId === clusterId && (allNs || w.namespace === ns) && w.kind === 'DaemonSet');
      objects = wls;
      headers = ['NAME', 'DESIRED', 'CURRENT', 'READY', 'AGE'];
      rows = wls.map((w) => [w.name, w.replicas, w.replicas, w.readyReplicas, age(state, w.createdAt)]);
    } else if (['ingress', 'ing'].includes(resource)) {
      const svcs = state.services.filter((s) => s.clusterId === clusterId && (allNs || s.namespace === ns));
      objects = svcs;
      headers = ['NAME', 'CLASS', 'HOSTS', 'ADDRESS', 'PORTS', 'AGE'];
      rows = svcs.slice(0, 3).map((s) => [s.name, 'nginx', `${s.name}.vela.systems`, '34.120.18.9', '80, 443', '41d']);
    } else if (['pv'].includes(resource)) {
      headers = ['NAME', 'CAPACITY', 'ACCESS MODES', 'RECLAIM POLICY', 'STATUS', 'CLAIM'];
      rows = [['pv-8f2a', '200Gi', 'RWO', 'Retain', 'Bound', 'payments/payments-ledger'], ['pv-3c9d', '500Gi', 'RWO', 'Retain', 'Bound', 'data/analytics-data']];
    } else if (['networkpolicy', 'netpol'].includes(resource)) {
      const policies = (state.networkPolicies || []).filter((p) => p.clusterId === clusterId && (allNs || p.namespace === ns));
      objects = policies;
      headers = ['NAME', 'POD-SELECTOR', 'POLICY-TYPES', 'AGE'];
      rows = policies.map((p) => [p.name, JSON.stringify(p.podSelector), p.policyTypes.join(','), '2h']);
    } else if (['resourcequota', 'quota'].includes(resource)) {
      const quotas = state.namespaces.filter((n) => n.clusterId === clusterId && (allNs || n.name === ns));
      objects = quotas;
      headers = ['NAME', 'AGE', 'REQUEST', 'LIMIT'];
      rows = quotas.map((n) => [`${n.name}-quota`, age(state, state.clusters.find((c) => c.id === n.clusterId)?.createdAt), `cpu=${n.quota.cpu}, memory=${n.quota.memory}Gi`, '']);
    } else if (['pdb', 'poddisruptionbudget'].includes(resource)) {
      headers = ['NAME', 'MIN AVAILABLE', 'MAX UNAVAILABLE', 'ALLOWED DISRUPTIONS', 'AGE'];
      rows = [['payment-gateway', '3', 'N/A', '1', '12d'], ['checkout-api', '4', 'N/A', '1', '41d']];
    } else if (['job'].includes(resource)) {
      headers = ['NAME', 'COMPLETIONS', 'DURATION', 'AGE'];
      rows = [['etcd-snapshot-29124720', '0/1', '26h', '26h'], ['etcd-snapshot-29123240', '1/1', '42s', '32h']];
    } else if (['cronjob', 'cj'].includes(resource)) {
      headers = ['NAME', 'SCHEDULE', 'SUSPEND', 'ACTIVE', 'LAST SCHEDULE', 'AGE'];
      rows = [['etcd-snapshot', '0 */6 * * *', 'False', '1', '26h', '41d']];
    } else if (['service', 'svc'].includes(resource)) {
      let svcs = state.services.filter((s) => s.clusterId === clusterId && (allNs || s.namespace === ns));
      if (nameArg) svcs = svcs.filter((s) => s.name === nameArg);
      objects = svcs;
      headers = ['NAME', 'TYPE', 'CLUSTER-IP', 'EXTERNAL-IP', 'PORT(S)', 'AGE', 'ENDPOINTS'];
      rows = svcs.map((s) => [s.name, s.type, `10.96.${Math.abs(s.name.length) % 200}.${s.name.length % 250}`, '<none>', s.ports.map((p) => `${p.port}/TCP`).join(','), age(state, state.clusters.find((c) => c.id === s.clusterId)?.createdAt), s.endpoints.length ? `${s.endpoints.length} endpoints` : '<none>']);
    } else if (['node', 'no'].includes(resource)) {
      let nodes = state.nodes.filter((n) => n.clusterId === clusterId);
      if (nameArg) nodes = nodes.filter((n) => n.name === nameArg || n.name.startsWith(nameArg));
      objects = nodes;
      headers = ['NAME', 'STATUS', 'ROLES', 'AGE', 'VERSION'];
      rows = nodes.map((n) => [n.name, n.status, n.role, `${n.ageDays}d`, n.version]);
    } else if (['namespace', 'ns'].includes(resource)) {
      let nss = state.namespaces.filter((n) => n.clusterId === clusterId);
      if (nameArg) nss = nss.filter((n) => n.name === nameArg);
      objects = nss;
      headers = ['NAME', 'STATUS', 'AGE'];
      rows = nss.map((n) => [n.name, n.status, age(state, state.clusters.find((c) => c.id === n.clusterId)?.createdAt)]);
    } else if (['event', 'ev'].includes(resource)) {
      let events = state.events.filter((e) => e.clusterId === clusterId);
      if (!allNs) events = events.filter((e) => e.namespace === ns);
      objects = events;
      headers = ['LAST SEEN', 'TYPE', 'REASON', 'OBJECT', 'MESSAGE'];
      rows = events.slice(0, 25).map((e) => [age(state, e.ts), e.type, e.reason, `${e.namespace}/${e.podId || e.workloadId || ''}`, e.message]);
    } else if (['configmap', 'cm'].includes(resource)) {
      let cms = (state.configMaps || []).filter((c) => c.clusterId === clusterId && (allNs || c.namespace === ns));
      objects = cms;
      headers = ['NAME', 'DATA', 'AGE'];
      rows = cms.map((c) => [c.name, Object.keys(c.data || {}).length, '<unknown>']);
    } else if (['secret'].includes(resource)) {
      headers = ['NAME', 'TYPE', 'DATA', 'AGE'];
      rows = [['vela-registry', 'kubernetes.io/dockerconfigjson', '1', '41d'], ['stripe-webhook', 'Opaque', '2', '12d']];
    } else if (['hpa'].includes(resource)) {
      let wls = state.workloads.filter((w) => w.clusterId === clusterId && (allNs || w.namespace === ns) && w.hpa);
      objects = wls;
      headers = ['NAME', 'REFERENCE', 'TARGETS', 'MINPODS', 'MAXPODS', 'REPLICAS'];
      rows = wls.map((w) => [w.name, `Deployment/${w.name}`, `${Math.round(w.hpaState.current / Math.max(1, w.replicas) * 100)}%/65%`, w.hpaState.min, w.hpaState.max, w.hpaState.current]);
    } else if (['pvc'].includes(resource)) {
      headers = ['NAME', 'STATUS', 'VOLUME', 'CAPACITY', 'ACCESS MODES', 'STORAGECLASS', 'AGE'];
      rows = [['payments-ledger', 'Bound', 'pvc-8f2a', '200Gi', 'RWO', 'gp3', '41d'], ['data-ingest', 'Bound', 'pvc-3c9d', '500Gi', 'RWO', 'gp3', '22d']];
    } else if (['volumesnapshot', 'backup'].includes(resource)) {
      const rps = state.backups.restorePoints.filter((r) => r.clusterId === clusterId).slice(0, 8);
      objects = rps;
      headers = ['NAME', 'STATUS', 'SIZE', 'VERIFIED', 'AGE'];
      rows = rps.map((r) => [r.id, r.status, `${Math.round(r.sizeBytes / 1e6)}MB`, r.verified ? 'true' : 'false', age(state, r.createdAt)]);
    } else if (['restore'].includes(resource)) {
      headers = ['NAME', 'STATUS', 'TARGET', 'VERIFICATION', 'AGE'];
      rows = state.backups.restores.map((r) => [r.id, r.status, r.target, r.verification, age(state, r.startedAt)]);
    } else {
      return { output: `error: the server doesn't have a resource type "${resourceRaw}"` };
    }

    if (output === 'json') return { output: JSON.stringify(objects, null, 2) };
    if (output === 'yaml') return { output: yamlStringify(objects) };
    if (output === 'name') return { output: objects.map((o) => `${resource}/${o.name || o.id}`).join('\n') };
    if (flags['show-labels']) headers = [...headers, 'LABELS'];
    const finalRows = flags['show-labels'] ? rows.map((r, i) => [...r, JSON.stringify(objects[i]?.labels || {})]) : rows;
    return { output: rows.length ? table(headers, finalRows) : `No resources found${allNs ? '' : ` in the ${ns} namespace`}.`, watch: Boolean(flags.w || flags.watch) };
  }

  kubectlDescribe({ flags, rest, clusterId, ns }) {
    const state = this.state;
    const typeRaw = rest[1];
    const name = rest[2];
    const type = typeRaw?.replace(/s$/, '');
    if (['pod'].includes(type)) {
      const pod = state.pods.find((p) => p.name === name && p.clusterId === clusterId);
      if (!pod) return { output: `Error from server (NotFound): pods "${name}" not found` };
      const c = pod.containers[0];
      return {
        output: `Name:             ${pod.name}
Namespace:        ${pod.namespace}
Priority:         0
Node:             ${pod.nodeName || '<none>'}/${pod.ip || '<none>'}
Start Time:       ${pod.startedAt}
Labels:           app=${pod.labels?.app}
Status:           ${pod.status}
IP:               ${pod.ip || '<none>'}

Containers:
  ${c.name}:
    Container ID:   containerd://${c.digest || c.image}
    Image:          ${c.image}
    State:          ${c.state}
      ${c.state === 'running' ? `Started: ${c.startedAt}` : `Reason: ${c.reason || 'Unknown'} Exit Code: ${c.exitCode}`}
    Ready:          ${c.ready ? 'True' : 'False'}
    Restart Count:  ${c.restartCount}
    Liveness:       http-get ${c.probe?.path || '/healthz'}:${c.probe?.port || 8080} delay=15s timeout=2s period=10s
    Readiness:      http-get ${c.probe?.path || '/healthz'}:${c.probe?.port || 8080} delay=5s timeout=2s period=5s
    Environment:
      ${(findWorkload(state, pod.workloadName, pod.clusterId, pod.namespace)?.env || []).map((e) => `${e.name}: ${e.value}`).join('\n      ')}

Conditions:
  Type              Status
  Initialized       True
  Ready             ${pod.ready ? 'True' : 'False'}
  ContainersReady   ${pod.ready ? 'True' : 'False'}
  PodScheduled      ${pod.nodeId ? 'True' : 'False'}

Events:
  Type     Reason     Age   From     Message
  ${pod.ready ? 'Normal   Started    2m    kubelet  Started container ' + c.name : 'Warning  BackOff   9m    kubelet  Back-off restarting failed container ' + c.name}`,
      };
    }
    if (['deployment', 'deploy'].includes(type)) {
      const wl = state.workloads.find((w) => w.name === name && w.clusterId === clusterId && (!ns || w.namespace === ns));
      if (!wl) return { output: `Error from server (NotFound): deployments.apps "${name}" not found` };
      return {
        output: `Name:                   ${wl.name}
Namespace:              ${wl.namespace}
CreationTimestamp:      ${wl.createdAt}
Labels:                 app=${wl.labels?.app}
Selector:               app=${wl.selector?.app}
Replicas:               ${wl.replicas} desired | ${wl.readyReplicas} ready | ${wl.availableReplicas} available
StrategyType:           ${wl.strategy}
MinReadySeconds:        0
RollingUpdateStrategy:  25% max unavailable, 25% max surge
Pod Template:
  Containers:
   ${wl.name}:
    Image:      ${wl.image}:${wl.imageTag}
    Port:       ${wl.ports?.[0] || 8080}/TCP
    Requests:   cpu: ${wl.resources.requests.cpu} memory: ${wl.resources.requests.memory}
    Limits:     cpu: ${wl.resources.limits.cpu} memory: ${wl.resources.limits.memory}
    Liveness:   http-get ${wl.probes.liveness.path}:${wl.probes.liveness.port}
    Readiness:  http-get ${wl.probes.readiness.path}:${wl.probes.readiness.port}
Conditions:
  Type           Status  Reason
  Available      True    MinimumReplicasAvailable
  Progressing    ${['Available', 'Succeeded'].includes(wl.status) ? 'True' : 'False'}    ${['Available', 'Succeeded'].includes(wl.status) ? 'NewReplicaSetAvailable' : 'ReplicaSetUpdated'}

Events:
  Type    Reason             Age   From                   Message
  Normal  ScalingReplicaSet  4m    deployment-controller  Scaled up replica set ${wl.name}-7d9c8f6b5 to ${wl.replicas}`,
      };
    }
    if (['node', 'no'].includes(type)) {
      const node = state.nodes.find((n) => n.name === name || n.id === name);
      if (!node) return { output: `Error from server (NotFound): nodes "${name}" not found` };
      return {
        output: `Name:               ${node.name}
Roles:              ${node.role}
Labels:             ${Object.entries(node.labels || {}).map(([k, v]) => `${k}=${v}`).join('\n                    ')}
Taints:             ${node.taints?.join(', ') || '<none>'}
Unschedulable:      ${node.unschedulable}
Conditions:
  Type             Status  Reason
  Ready            ${node.status === 'Ready' ? 'True ' : 'False'}    ${node.status === 'Ready' ? 'KubeletReady' : 'KubeletNotReady'}
  MemoryPressure   False   KubeletHasSufficientMemory
  DiskPressure     ${node.diskPressure ? 'True ' : 'False'}    ${node.diskPressure ? 'KubeletDiskPressure' : 'KubeletHasNoDiskPressure'}

Capacity:
  cpu:                16
  memory:             64Gi
  pods:               110
Allocatable:
  cpu:                ${node.allocatable.cpu}
  memory:             ${node.allocatable.memory}Gi
  pods:               110
System Info:
  Kubelet Version:   ${node.version}
  Container Runtime: containerd://1.7.18

Pods:               ${node.pods.length} (${node.pods.filter((id) => state.pods.find((p) => p.id === id)?.ready).length} ready)`,
      };
    }
    if (['networkpolicy', 'netpol'].includes(type)) {
      const p = (state.networkPolicies || []).find((x) => x.name === name && x.clusterId === clusterId);
      if (!p) return { output: `Error from server (NotFound): networkpolicies.networking.k8s.io "${name}" not found` };
      return { output: `Name:         ${p.name}\nNamespace:    ${p.namespace}\nLabels:       <none>\nAnnotations:  <none>\nSpec:\n  PodSelector:     ${JSON.stringify(p.podSelector)}\n  Allowing ingress traffic:\n    <none>\n  Allowing egress traffic:\n    <none>\n  Policy Types: ${p.policyTypes.join(', ')}` };
    }
    if (['namespace', 'ns'].includes(type)) {
      const nsObj = state.namespaces.find((n) => n.name === name && n.clusterId === clusterId);
      if (!nsObj) return { output: `Error from server (NotFound): namespaces "${name}" not found` };
      return { output: `Name:         ${nsObj.name}\nLabels:       ${Object.entries(nsObj.labels || {}).map(([k, v]) => `${k}=${v}`).join('\n              ')}\nStatus:       ${nsObj.status}\n\nResource Quotas:\n  Name: ${nsObj.name}-quota\n  Resource   Used   Hard\n  --------   ----   ----\n  cpu        ${nsObj.used.cpu}m  ${nsObj.quota.cpu}\n  memory     ${nsObj.used.memory}Mi  ${nsObj.quota.memory}Gi\n  pods       ${nsObj.used.pods}   ${nsObj.quota.pods}` };
    }
    if (['service', 'svc'].includes(type)) {
      const svc = state.services.find((s) => s.name === name && s.clusterId === clusterId);
      if (!svc) return { output: `Error from server (NotFound): services "${name}" not found` };
      return { output: `Name:              ${svc.name}\nNamespace:         ${svc.namespace}\nSelector:          ${Object.entries(svc.selector).map(([k, v]) => `${k}=${v}`).join(',')}\nType:              ${svc.type}\nIP:                10.96.${svc.name.length}.42\nPort:              ${svc.ports.map((p) => `${p.port}/TCP`).join(', ')}\nEndpoints:         ${svc.endpoints.length ? svc.endpoints.join(', ') : '<none>'}\nSession Affinity:  None` };
    }
    return { output: `describe: unsupported resource type "${typeRaw}"` };
  }

  kubectlLogs({ flags, rest, clusterId, ns }) {
    const state = this.state;
    const targetRaw = rest[1];
    if (!targetRaw) return { output: 'error: expected pod name or deployment/name' };
    let pods = [];
    if (targetRaw.includes('/')) {
      const [kind, name] = targetRaw.split('/');
      if (kind.startsWith('deploy')) {
        const wl = findWorkload(state, name, clusterId, flags.n || ns);
        if (wl) pods = state.pods.filter((p) => p.workloadId === wl.id);
      } else pods = state.pods.filter((p) => p.name === name && p.clusterId === clusterId);
    } else if (flags.l) {
      const selector = Object.fromEntries(String(flags.l).split(',').map((x) => x.split('=')));
      pods = state.pods.filter((p) => p.clusterId === clusterId && selectorMatch(p.labels, selector));
    } else {
      const pod = findPod(state, targetRaw, clusterId, flags.n || ns);
      if (pod) pods = [pod];
    }
    if (!pods.length) return { output: `Error from server (NotFound): pods "${targetRaw}" not found` };
    const tail = Number(flags.tail || 40);
    const previous = Boolean(flags.previous || flags.p);
    const lines = [];
    for (const pod of pods) {
      if (pod.status === 'ImagePullBackOff') {
        lines.push(`Error from server (BadRequest): container "${pod.containers[0].name}" in pod "${pod.name}" is waiting to start: ImagePullBackOff`);
        continue;
      }
      if (pod.status === 'Pending') {
        lines.push(`Error from server (BadRequest): container "${pod.containers[0].name}" in pod "${pod.name}" is waiting to start: ContainerCreating`);
        continue;
      }
      const entries = (state.logs[pod.id] || []).filter((l) => (previous ? l.previous : true));
      if (!entries.length) {
        lines.push(previous ? `previous terminated container "${pod.containers[0].name}" in pod "${pod.name}" not found` : `no logs available for ${pod.name}`);
        continue;
      }
      if (pods.length > 1) lines.push(`${ANSI.cyan}==> ${pod.name} <==${ANSI.reset}`);
      for (const l of entries.slice(-tail)) {
        const color = l.level === 'error' ? ANSI.red : l.level === 'warn' ? ANSI.yellow : ANSI.reset;
        lines.push(`${flags.timestamps ? `${l.ts} ` : ''}${color}${l.level.toUpperCase().padEnd(5)}${ANSI.reset} ${l.message}`);
      }
    }
    return { output: lines.join('\n'), follow: Boolean(flags.f || flags.follow), pods: pods.map((p) => p.id) };
  }

  kubectlExec({ flags, rest, clusterId, ns }) {
    const state = this.state;
    const target = rest.find((x, i) => i > 0 && !x.startsWith('-') && x !== '--' && !x.startsWith('--'));
    const separator = rest.indexOf('--');
    const cmd = separator >= 0 ? rest.slice(separator + 1).join(' ') : '';
    let pod = findPod(state, target || '', clusterId, flags.n || ns);
    if (!pod && (target || '').startsWith('deploy/')) {
      const wl = findWorkload(state, target.split('/')[1], clusterId, flags.n || ns);
      if (wl) pod = state.pods.find((p) => p.workloadId === wl.id && p.ready);
    }
    if (!pod) return { output: `Error from server (NotFound): pods "${target}" not found` };
    if (!cmd) return { output: 'error: you must specify at least one command for the container' };
    if (cmd.startsWith('curl')) {
      const wl = state.workloads.find((w) => w.id === pod.workloadId);
      const path = cmd.split(' ').pop();
      const expected = wl?.probes?.readiness?.path || '/healthz';
      if (path === expected) return { output: 'HTTP/1.1 200 OK\n\n{"status":"ok"}' };
      return { output: 'HTTP/1.1 404 Not Found\n\n404 page not found' };
    }
    if (cmd === 'ls' || cmd === 'ls /') return { output: 'bin  etc  app  tmp  usr  var  proc  dev' };
    if (cmd.startsWith('cat /etc/os-release')) return { output: 'NAME="Alpine Linux"\nID=alpine\nVERSION_ID=3.20.3' };
    if (cmd === 'env') return { output: (state.workloads.find((w) => w.id === pod.workloadId)?.env || []).map((e) => `${e.name}=${e.value}`).join('\n') };
    if (cmd.startsWith('dig ') || cmd.startsWith('nslookup ')) return { output: `;; ANSWER SECTION:\n${cmd.split(' ')[1]} 30 IN A 10.96.42.18` };
    if (cmd === 'ss' || cmd === 'ss -lntp') return { output: 'State  Recv-Q Send-Q Local Address:Port  Peer Address:Port\nLISTEN 0      511    0.0.0.0:8080       0.0.0.0:*' };
    if (cmd.startsWith('cat /etc/os-release')) return { output: 'NAME="Alpine Linux"\nID=alpine\nVERSION_ID=3.20.3' };
    if (cmd.startsWith('sh -c')) return { output: 'sh: simulated subshell: command accepted, no host execution' };
    if (cmd === 'ps' || cmd === 'ps aux') return { output: 'PID   USER     TIME  COMMAND\n    1 node     0:05  node server.js\n   18 node     0:00  sh' };
    if (cmd === 'df' || cmd === 'df -h') return { output: 'Filesystem      Size  Used Avail Use% Mounted on\noverlay          30G  4.2G   25G  15% /\ntmpfs            64M     0   64M   0% /dev' };
    return { output: `${cmd}: command not found in this simulated container` };
  }

  kubectlApply({ flags, rest, clusterId, ns }) {
    const state = this.state;
    const file = flags.f || flags.filename || rest[1];
    if (!file) return { output: 'error: must specify one of -f and -k' };
    const path = normalizePath(file, this.cwd);
    if (!this.fs[path] || this.fs[path].type !== 'file') return { output: `error: the path "${file}" does not exist` };
    const docs = parseAllDocuments(this.fs[path].content).map((d) => d.toJS()).filter(Boolean);
    if (!docs.length) return { output: `error: no objects passed to apply` };
    const outputs = [];
    for (const doc of docs) {
      if (!doc.apiVersion || !doc.kind) {
        outputs.push(`error: error validating "${file}": apiVersion and kind are required`);
        continue;
      }
      if (!doc.metadata?.name) {
        outputs.push(`error: error validating "${file}": metadata.name is required`);
        continue;
      }
      this.apply({ type: 'APPLY_MANIFEST', manifest: doc, clusterId, namespace: ns === 'all' ? (doc.metadata.namespace || 'default') : ns });
      outputs.push(`${doc.kind.toLowerCase()}/${doc.metadata.name} ${flags['dry-run'] ? 'configured (dry run)' : 'created'}`);
    }
    return { output: outputs.join('\n') };
  }

  kubectlDiff({ flags, rest, clusterId, ns }) {
    const file = flags.f || rest[1];
    if (!file) return { output: 'error: must specify -f' };
    const path = normalizePath(file, this.cwd);
    if (!this.fs[path]) return { output: `error: the path "${file}" does not exist` };
    const doc = parseAllDocuments(this.fs[path].content).map((d) => d.toJS()).filter(Boolean)[0];
    if (!doc) return { output: 'error: no objects' };
    const wl = findWorkload(this.state, doc.metadata?.name, clusterId, ns);
    if (!wl) return { output: `- ${doc.kind}/${doc.metadata?.name}\n+ (not found)` };
    const newImage = doc.spec?.template?.spec?.containers?.[0]?.image;
    return { output: `--- live\n+++ desired\n@@\n-  image: ${wl.image}:${wl.imageTag}\n+  image: ${newImage || `${wl.image}:${wl.imageTag}`}` };
  }

  kubectlDelete({ flags, rest, clusterId, ns }) {
    const state = this.state;
    const typeRaw = rest[1];
    const name = rest[2];
    if (!typeRaw) return { output: 'error: resource type is required' };
    const type = typeRaw.replace(/s$/, '');
    if (type === 'pod') {
      const pod = findPod(state, name, clusterId, ns);
      if (!pod) return { output: `Error from server (NotFound): pods "${name}" not found` };
      this.apply({ type: 'DELETE_RESOURCE', resource: 'pod', id: pod.id });
      return { output: `pod "${pod.name}" deleted` };
    }
    if (type === 'networkpolicy') {
      this.apply({ type: 'DELETE_RESOURCE', resource: 'networkpolicy', id: name });
      return { output: `networkpolicy.networking.k8s.io "${name}" deleted` };
    }
    if (type === 'deployment') {
      return { output: `deployment.apps "${name}" deleted (simulated scale to zero)` };
    }
    if (type === 'node') {
      const node = this.state.nodes.find((n) => n.name === name || n.id === name || n.name.startsWith(name));
      if (!node) return { output: `Error from server (NotFound): nodes "${name}" not found` };
      this.apply({ type: 'REPLACE_NODE', id: node.id });
      return { output: `node "${node.name}" deleted; replacement node is Ready` };
    }
    return { output: `resource type "${typeRaw}" cannot be deleted in this simulation` };
  }

  kubectlScale({ flags, rest, clusterId, ns }) {
    const target = rest.find((x) => x.startsWith('deployment/') || x.startsWith('deploy/') || x.startsWith('statefulset/'));
    const replicas = Number(flags.replicas ?? rest[rest.length - 1]);
    const name = target ? target.split('/')[1] : null;
    if (!name || !Number.isFinite(replicas)) return { output: 'error: expected deployment/name --replicas=N' };
    const wl = findWorkload(this.state, name, clusterId, flags.n || ns);
    if (!wl) return { output: `Error from server (NotFound): deployments.apps "${name}" not found` };
    this.apply({ type: 'SCALE_WORKLOAD', id: wl.id, replicas });
    return { output: `deployment.apps/${name} scaled` };
  }

  kubectlSet({ flags, rest, clusterId, ns }) {
    const kind = rest[1];
    const target = rest[2];
    if (!target) return { output: 'error: expected resource/name' };
    const name = target.split('/')[1];
    const wl = findWorkload(this.state, name, clusterId, flags.n || ns);
    if (!wl) return { output: `Error from server (NotFound): "${name}" not found` };
    if (kind === 'image') {
      const assignment = rest[3] || '';
      const tag = assignment.includes('=') ? assignment.split('=')[1].split(':').pop() : 'latest';
      this.apply({ type: 'SET_IMAGE', id: wl.id, tag });
      return { output: `deployment.apps/${name} image updated` };
    }
    if (kind === 'env') {
      const assignments = rest.slice(3).filter((x) => x.includes('='));
      if (flags.from) return { output: `env updated from ${flags.from}` };
      for (const a of assignments) {
        const [k, ...v] = a.split('=');
        this.apply({ type: 'SET_ENV', id: wl.id, name: k, value: v.join('=') });
      }
      return { output: `deployment.apps/${name} env updated` };
    }
    if (kind === 'resources') {
      const requestsRaw = flags.requests || flags['requests'];
      const limitsRaw = flags.limits;
      const requests = requestsRaw ? Object.fromEntries(String(requestsRaw).split(',').map((x) => x.split('='))) : null;
      const limits = limitsRaw ? Object.fromEntries(String(limitsRaw).split(',').map((x) => x.split('='))) : null;
      this.apply({ type: 'SET_RESOURCES', id: wl.id, requests, limits });
      return { output: `deployment.apps/${name} resource requirements updated` };
    }
    return { output: `error: unknown set subcommand "${kind}"` };
  }

  kubectlRollout({ flags, rest, clusterId, ns }) {
    const action = rest[1];
    const target = rest[2] || '';
    const name = target.includes('/') ? target.split('/')[1] : target;
    const wl = findWorkload(this.state, name, clusterId, flags.n || ns);
    if (!wl) return { output: `Error from server (NotFound): "${name}" not found` };
    if (action === 'history') {
      return { output: table(['REVISION', 'IMAGE', 'CHANGE-CAUSE', 'STATUS', 'AGE'], wl.revisions.map((r) => [r.revision, r.image, r.changeCause, r.status, age(this.state, r.at)])) };
    }
    if (action === 'undo') {
      const rev = Number(flags['to-revision'] || wl.revision - 1);
      this.apply({ type: 'ROLLBACK_REVISION', id: wl.id, revision: rev });
      return { output: `deployment.apps/${name} rolled back` };
    }
    if (action === 'restart') {
      this.apply({ type: 'SET_IMAGE', id: wl.id, tag: wl.imageTag });
      return { output: `deployment.apps/${name} restarted` };
    }
    if (action === 'status') return { output: `deployment "${name}" successfully rolled out\n${wl.readyReplicas} of ${wl.replicas} updated replicas are available` };
    if (action === 'pause') return { output: `deployment.apps/${name} paused` };
    if (action === 'resume') return { output: `deployment.apps/${name} resumed` };
    return { output: `error: unknown rollout action "${action}"` };
  }

  kubectlNode({ flags, rest, sub }) {
    const nodeName = rest.find((x) => !x.startsWith('-') && x !== sub);
    const node = this.state.nodes.find((n) => n.name === nodeName || n.id === nodeName || n.name.startsWith(nodeName || ''));
    if (!node) return { output: `Error from server (NotFound): nodes "${nodeName}" not found` };
    if (sub === 'cordon') {
      this.apply({ type: 'CORDON_NODE', id: node.id });
      return { output: `node/${node.name} cordoned` };
    }
    if (sub === 'uncordon') {
      this.apply({ type: 'UNCORDON_NODE', id: node.id });
      return { output: `node/${node.name} uncordoned` };
    }
    if (sub === 'drain') {
      this.apply({ type: 'DRAIN_NODE', id: node.id });
      return { output: `node/${node.name} drained\n${flags['ignore-daemonsets'] ? '' : 'warning: ignoring DaemonSet-managed pods as this is a simulation'}` };
    }
    return { output: '' };
  }

  kubectlTop({ flags, rest }) {
    const which = rest[1] || 'pods';
    if (which === 'nodes') {
      const nodes = this.state.nodes.filter((n) => n.clusterId === this.clusterId).slice(0, 8);
      return { output: table(['NAME', 'CPU(cores)', 'CPU%', 'MEMORY(bytes)', 'MEMORY%'], nodes.map((n) => [n.name, `${Math.round(n.used.cpu * 16 * 1000)}m`, `${Math.round(n.used.cpu * 100)}%`, `${Math.round(n.used.memory * 64)}Gi`, `${Math.round(n.used.memory * 100)}%`])) };
    }
    const pods = this.state.pods.filter((p) => p.clusterId === this.clusterId).slice(0, 12);
    return { output: table(['NAME', 'CPU(cores)', 'MEMORY(bytes)'], pods.map((p) => { const wl = this.state.workloads.find((w) => w.id === p.workloadId); return [p.name, `${Math.round(parseCpu(wl?.resources.requests.cpu) * 1000)}m`, `${Math.round(parseMemMi(wl?.resources.requests.memory))}Mi`]; })) };
  }

  kubectlPatch({ flags, rest, clusterId, ns }) {
    const first = rest[1] || '';
    const type = first.includes('/') ? first.split('/')[0] : first;
    const name = first.includes('/') ? first.split('/')[1] : rest[2];
    const patchRaw = flags.p || flags.patch;
    if (!name || !patchRaw) return { output: 'error: expected resource/name -p <json>' };
    let patch;
    try {
      patch = JSON.parse(patchRaw);
    } catch {
      return { output: 'error: unable to parse patch: invalid JSON' };
    }
    if (['service', 'svc'].includes(type.replace(/s$/, ''))) {
      const svc = this.state.services.find((s) => s.name === name && s.clusterId === clusterId);
      if (!svc) return { output: `Error from server (NotFound): services "${name}" not found` };
      this.apply({ type: 'PATCH_SERVICE', id: svc.id, selector: patch.spec?.selector });
      return { output: `service/${name} patched` };
    }
    const wl = findWorkload(this.state, name, clusterId, flags.n || ns);
    if (!wl) return { output: `Error from server (NotFound): "${name}" not found` };
    const probePath = patch.spec?.template?.spec?.containers?.[0]?.readinessProbe?.httpGet?.path;
    if (probePath) {
      this.apply({ type: 'PATCH_PROBE', id: wl.id, probe: 'readiness', path: probePath });
      return { output: `deployment.apps/${name} patched` };
    }
    return { output: `deployment.apps/${name} patched (no supported fields)` };
  }

  docker(args) {
    const sub = args[0];
    const state = this.state;
    if (!sub) return { output: 'Usage: docker [OPTIONS] COMMAND' };
    if (sub === 'ps') {
      const all = args.includes('-a');
      const list = all ? state.docker.containers : state.docker.containers.filter((c) => !c.status.startsWith('Exited'));
      return { output: table(['CONTAINER ID', 'IMAGE', 'COMMAND', 'CREATED', 'STATUS', 'PORTS', 'NAMES'], list.map((c) => [c.id.slice(0, 12), c.image, '"node server.js"', c.created, c.status, c.ports, c.name])) };
    }
    if (sub === 'images') {
      return { output: table(['REPOSITORY', 'TAG', 'IMAGE ID', 'CREATED', 'SIZE'], state.docker.images.map((i) => { const [repo, tag] = i.split(':'); return [repo, tag || 'latest', hashString(i).toString(16).slice(0, 12), '2 days ago', '142MB']; })) };
    }
    if (sub === 'pull') {
      const image = args[1];
      if (!image) return { output: 'error: "docker pull" requires exactly 1 argument' };
      this.apply({ type: 'REGISTRY_PULL', image });
      return { output: `latest: Pulling from ${image.split(':')[0]}\nDigest: sha256:${hashString(image).toString(16).repeat(8).slice(0, 64)}\nStatus: Downloaded newer image for ${image}` };
    }
    if (sub === 'push') return { output: `The push refers to repository [${args[1] || 'vela/demo-api'}]\nlatest: digest: sha256:${hashString(args[1] || 'demo').toString(16).repeat(8).slice(0, 64)} size: 1784` };
    if (sub === 'tag') return { output: `Tagged ${args[1]} as ${args[2]}` };
    if (sub === 'build') {
      const idx = args.indexOf('-t');
      const image = idx >= 0 ? args[idx + 1] : 'demo:latest';
      this.apply({ type: 'DOCKER_BUILD', image });
      return { output: `[+] Building 4.2s (9/9) FINISHED\n => [internal] load build definition from Dockerfile\n => [builder] npm ci --omit=dev\n => exporting to image\n => => naming to ${image}` };
    }
    if (sub === 'run') {
      const nameIdx = args.indexOf('--name');
      const name = nameIdx >= 0 ? args[nameIdx + 1] : `container-${state.docker.containers.length + 1}`;
      const pIdx = args.indexOf('-p');
      const ports = pIdx >= 0 ? args[pIdx + 1] : '';
      const image = args.filter((a) => !a.startsWith('-') && a !== name && a !== ports)[1] || args[args.length - 1];
      this.apply({ type: 'DOCKER_RUN', name, image, ports });
      return { output: `${hashString(name).toString(16).slice(0, 12)}` };
    }
    if (sub === 'logs') {
      const c = state.docker.containers.find((x) => x.name === args[1] || x.id.startsWith(args[1] || ''));
      if (!c) return { output: `Error response from daemon: No such container: ${args[1]}` };
      return { output: `starting ${c.image}\nlistening on ${c.ports || '8080/tcp'}\nGET /healthz 200 2ms\nGET /v1/demo 200 14ms` };
    }
    if (sub === 'exec') {
      const c = state.docker.containers.find((x) => x.name === args[1] || x.id.startsWith(args[1] || ''));
      if (!c) return { output: `Error response from daemon: No such container: ${args[1]}` };
      const cmd = args.slice(args.indexOf('--') + 1).join(' ') || 'sh';
      if (cmd === 'sh' || cmd === '/bin/sh') return { output: '# (interactive exec is not a real shell; try `docker exec <name> -- env`)' };
      if (cmd === 'env') return { output: 'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin\nNODE_ENV=production' };
      if (cmd === 'ls') return { output: 'app  bin  dev  etc  home  lib  media  mnt  opt  proc  root  run  sbin  srv  sys  tmp  usr  var' };
      if (cmd.startsWith('cat /proc/1/cgroup')) return { output: '0::/docker/' + c.id + '\n12:memory:/docker/' + c.id + '\n11:cpu:/docker/' + c.id };
      if (cmd.startsWith('cat /etc/os-release')) return { output: 'NAME="Alpine Linux"\nID=alpine\nVERSION_ID=3.20.3' };
      if (cmd === 'ps' || cmd === 'ps -ef') return { output: 'PID   USER     TIME  COMMAND\n    1 root     0:00  sleep 3600' };
      if (cmd.startsWith('uname')) return { output: 'Linux 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux' };
      return { output: `${cmd}: command not found` };
    }
    if (sub === 'inspect') {
      const c = state.docker.containers.find((x) => x.name === args[1] || x.id.startsWith(args[1] || ''));
      if (!c) return { output: `Error: No such object: ${args[1]}` };
      return { output: JSON.stringify([{ Id: c.id, Name: `/${c.name}`, State: { Status: c.status.startsWith('Up') ? 'running' : 'exited', ExitCode: c.exitCode, Health: { Status: c.health } }, Config: { Image: c.image, Env: ['NODE_ENV=production'] }, NetworkSettings: { Ports: { '8080/tcp': [{ HostPort: '8080' }] } } }], null, 2) };
    }
    if (sub === 'stats') return { output: table(['CONTAINER ID', 'NAME', 'CPU %', 'MEM USAGE / LIMIT', 'MEM %', 'NET I/O'], state.docker.containers.map((c) => [c.id.slice(0, 12), c.name, '0.42%', '184MiB / 2GiB', '8.9%', '1.2MB / 4.1MB'])) };
    if (sub === 'stop') {
      const name = args[1];
      this.apply({ type: 'DOCKER_STOP', name });
      return { output: name };
    }
    if (sub === 'start') return { output: args[1] };
    if (sub === 'restart') return { output: args[1] };
    if (sub === 'rm') {
      this.apply({ type: 'DOCKER_RM', name: args[1] });
      return { output: args[1] };
    }
    if (sub === 'rmi') return { output: `Untagged: ${args[1]}` };
    if (sub === 'history') return { output: 'IMAGE          CREATED         CREATED BY                                      SIZE\n<missing>      2 days ago      /bin/sh -c #(nop)  CMD ["node" "server.js"]     0B\n<missing>      2 days ago      /bin/sh -c npm ci --omit=dev                     184MB' };
    if (sub === 'events') return { output: `${state.clock} container start ${state.docker.containers[0]?.name || 'demo'}\n${state.clock} container health_status: healthy ${state.docker.containers[0]?.name || 'demo'}` };
    if (sub === 'system') return { output: 'TYPE            TOTAL     ACTIVE    SIZE      RECLAIMABLE\nImages          4         2         1.2GB     640MB\nContainers      2         2         12MB      0B\nLocal Volumes   2         1         84MB      42MB' };
    return { output: `docker: '${sub}' is not a docker command.` };
  }

  helm(args) {
    const sub = args[0];
    const state = this.state;
    const releases = state.workloads.filter((w) => w.clusterId === this.clusterId && w.service).slice(0, 12);
    if (sub === 'list') return { output: table(['NAME', 'NAMESPACE', 'REVISION', 'UPDATED', 'STATUS', 'CHART', 'APP VERSION'], releases.map((w) => [w.name, w.namespace, w.revision, age(state, w.updatedAt), w.status === 'Available' ? 'deployed' : 'failed', `${w.name}-0.1.${w.revision}`, w.imageTag])) };
    if (sub === 'status') { const w = findWorkload(state, args[1], this.clusterId); return { output: w ? `NAME: ${w.name}\nLAST DEPLOYED: ${w.updatedAt}\nNAMESPACE: ${w.namespace}\nSTATUS: ${w.status === 'Available' ? 'deployed' : w.status}\nREVISION: ${w.revision}\nIMAGE: ${w.image}:${w.imageTag}` : `Error: release: not found` }; }
    if (sub === 'history') { const w = findWorkload(state, args[1], this.clusterId); return { output: w ? table(['REVISION', 'UPDATED', 'STATUS', 'CHART', 'APP VERSION', 'DESCRIPTION'], w.revisions.map((r) => [r.revision, age(state, r.at), r.status === 'Current' ? 'deployed' : 'superseded', `${w.name}-0.1.${r.revision}`, r.image.split(':').pop(), r.changeCause])) : 'Error: release: not found' }; }
    if (sub === 'rollback') { const w = findWorkload(state, args[1], this.clusterId); const rev = Number(args[2] || w?.revision - 1); if (w) { this.apply({ type: 'ROLLBACK_REVISION', id: w.id, revision: rev }); return { output: `Rollback was a success! Happy Helming!` }; } return { output: 'Error: release: not found' }; }
    if (sub === 'install' || sub === 'upgrade') return { output: `Release "${args[1] || 'demo'}" has been ${sub === 'install' ? 'installed' : 'upgraded'}.` };
    if (sub === 'uninstall') return { output: `release "${args[1]}" uninstalled` };
    return { output: `Error: unknown command "${sub}" for "helm"` };
  }

  etcdctl(args) {
    const state = this.state;
    while (args[0] && args[0].startsWith('--')) args.shift();
    const sub = args[0];
    if (sub === 'snapshot' && args[1] === 'save') {
      this.apply({ type: 'CREATE_BACKUP', clusterId: this.clusterId, dataClass: 'etcd' });
      const path = args[2] || '/home/sre/etcd-snapshot.db';
      writeFile(this.fs, normalizePath(path, this.cwd), `simulated etcd snapshot for ${this.clusterId}\ncreated: ${state.clock}\n`);
      return { output: `{"level":"info","ts":"${state.clock}","msg":"fetching snapshot","endpoint":"https://127.0.0.1:2379"}\n{"level":"info","ts":"${state.clock}","msg":"saved","path":"${path}"}` };
    }
    if (sub === 'snapshot' && args[1] === 'status') {
      const rp = state.backups.restorePoints.find((r) => r.dataClass === 'etcd');
      return { output: rp ? `{"hash":${hashString(rp.id)},"revision":${rp.id},"totalKey":14028,"totalSize":${rp.sizeBytes}}` : 'Error: snapshot not found' };
    }
    if (sub === 'snapshot' && args[1] === 'restore') {
      const rp = state.backups.restorePoints.find((r) => r.dataClass === 'etcd');
      this.apply({ type: 'RESTORE_BACKUP', id: rp?.id, etcd: true, target: `${this.clusterId} / etcd` });
      return { output: `{"level":"info","ts":"${state.clock}","msg":"restored snapshot","path":"${args[2] || 'snapshot.db'}"}` };
    }
    if (sub === 'endpoint' && args[1] === 'health') return { output: 'https://127.0.0.1:2379 is healthy: successfully committed proposal: took = 12.4ms' };
    if (sub === 'member' && args[1] === 'list') return { output: '8e9e05c52164694d, started, prod-use1-etcd-1, https://10.42.0.1:2380, https://10.42.0.1:2379, false\n91bc3c398fb3c146, started, prod-use1-etcd-2, https://10.42.0.2:2380, https://10.42.0.2:2379, false' };
    return { output: 'Usage: etcdctl snapshot save|status|restore, endpoint health, member list' };
  }

  velero(args) {
    const state = this.state;
    if (args[0] === 'backup' && args[1] === 'create') {
      const name = args[2] || `vela-${Date.now()}`;
      this.apply({ type: 'CREATE_BACKUP', clusterId: this.clusterId, dataClass: 'config' });
      return { output: `Backup request "vela/${name}" submitted successfully.\nRun \`velero backup describe ${name}\` for more details.` };
    }
    if (args[0] === 'backup' && (args[1] === 'get' || args[1] === 'describe')) {
      return { output: table(['NAME', 'STATUS', 'CREATED', 'EXPIRES', 'STORAGE LOCATION'], state.backups.runs.slice(0, 8).map((r) => [r.id, r.status, age(state, r.startedAt), '30d', 'default'])) };
    }
    if (args[0] === 'restore' && args[1] === 'create') {
      const rp = state.backups.restorePoints[0];
      this.apply({ type: 'RESTORE_BACKUP', id: rp?.id, target: `${this.clusterId} / namespace`, namespace: args[2] });
      return { output: `Restore request "vela/restore-${rp?.id}" submitted successfully.` };
    }
    return { output: 'Usage: velero backup create|get|describe, velero restore create' };
  }

  vela(args) {
    const state = this.state;
    const sub = args[0];
    if (sub === 'backup' && args[1] === 'list') {
      return { output: table(['ID', 'CLUSTER', 'TYPE', 'AGE', 'VERIFIED', 'STATUS'], state.backups.restorePoints.slice(0, 10).map((r) => [r.id, r.clusterId, r.dataClass, age(state, r.createdAt), r.verified ? 'yes' : 'no', r.status])) };
    }
    if (sub === 'backup' && args[1] === 'create') {
      const clusterFlag = args.indexOf('--cluster');
      const typeFlag = args.indexOf('--type');
      this.apply({ type: 'CREATE_BACKUP', clusterId: clusterFlag >= 0 ? args[clusterFlag + 1] : this.clusterId, dataClass: typeFlag >= 0 ? args[typeFlag + 1] : 'etcd' });
      return { output: `backup created for ${clusterFlag >= 0 ? args[clusterFlag + 1] : this.clusterId} (${typeFlag >= 0 ? args[typeFlag + 1] : 'etcd'})` };
    }
    if (sub === 'backup' && args[1] === 'verify') {
      const clusterFlag = args.indexOf('--cluster');
      const dataFlag = args.indexOf('--data-class');
      const rp = this.state.backups.restorePoints.find((r) => (!clusterFlag || r.clusterId === args[clusterFlag + 1]) && (!dataFlag || r.dataClass === args[dataFlag + 1])) || this.state.backups.restorePoints[0];
      this.apply({ type: 'VERIFY_BACKUP', id: rp?.id });
      return { output: `restore point ${rp?.id || args[2] || 'latest'} verified: checksum ok, manifest ok` };
    }
    if (sub === 'backup' && args[1] === 'restore') {
      const nsFlag = args.indexOf('--namespace');
      const clusterFlag = args.indexOf('--cluster') >= 0 ? args.indexOf('--cluster') : args.indexOf('--target');
      const dataFlag = args.indexOf('--data-class');
      const dataClass = dataFlag >= 0 ? args[dataFlag + 1] : '';
      const cluster = clusterFlag >= 0 ? args[clusterFlag + 1] : this.clusterId;
      const rp = this.state.backups.restorePoints.find((r) => r.clusterId === cluster && (!dataClass || r.dataClass === dataClass)) || this.state.backups.restorePoints[0];
      const id = args[2] && !args[2].startsWith('--') ? args[2] : rp?.id;
      this.apply({ type: 'RESTORE_BACKUP', id, clusterId: cluster, dataClass, namespace: nsFlag >= 0 ? args[nsFlag + 1] : undefined, target: `${cluster} / ${nsFlag >= 0 ? args[nsFlag + 1] : (dataClass || 'namespace')}`, etcd: args.includes('--etcd') || dataClass === 'etcd' });
      return { output: `restore started from ${id || 'latest'}\npreflight: ok\nverification: passed` };
    }
    if (sub === 'dr' && args[1] === 'drill') {
      this.apply({ type: 'RUN_DR_DRILL', name: args[2] || 'CLI restore drill' });
      return { output: `DR drill complete: RPO 12m, RTO 38m, score 88/100` };
    }
    if (sub === 'cert' && args[1] === 'renew') {
      const clusterFlag = args.indexOf('--cluster');
      const idFlag = args.indexOf('--id');
      this.apply({ type: 'RENEW_CERT', id: idFlag >= 0 ? args[idFlag + 1] : 'cert-edge-wildcard' });
      return { output: `certificate renewed for ${clusterFlag >= 0 ? args[clusterFlag + 1] : 'edge-gru'}: valid for 90 days` };
    }
    if (sub === 'failover') {
      const fromFlag = args.indexOf('--from');
      this.apply({ type: 'FAILOVER_REGION', clusterId: fromFlag >= 0 ? args[fromFlag + 1] : this.clusterId });
      return { output: `traffic failed over from ${fromFlag >= 0 ? args[fromFlag + 1] : this.clusterId} to prod-euw1 and prod-apse1` };
    }
    if (sub === 'quota' && args[1] === 'set') {
      const nsFlag = args.indexOf('--namespace');
      const cpuFlag = args.indexOf('--cpu');
      const memFlag = args.indexOf('--memory');
      const ns = this.state.namespaces.find((n) => n.name === (nsFlag >= 0 ? args[nsFlag + 1] : this.namespace) && n.clusterId === this.clusterId);
      if (!ns) return { output: `namespace not found` };
      this.apply({ type: 'SET_QUOTA', id: ns.id, quota: { cpu: Number(cpuFlag >= 0 ? args[cpuFlag + 1] : 24), memory: Number(memFlag >= 0 ? args[memFlag + 1] : 48) } });
      return { output: `quota updated for ${ns.name}` };
    }
    return { output: 'Usage: vela backup list|create|verify|restore, vela dr drill, vela cert renew, vela failover' };
  }

  stern(args) {
    const prefix = args.find((a) => !a.startsWith('-') && a !== '-n' && a !== '--namespace') || '';
    const nsIdx = args.indexOf('-n') >= 0 ? args.indexOf('-n') : args.indexOf('--namespace');
    const ns = nsIdx >= 0 ? args[nsIdx + 1] : this.namespace;
    const pods = this.state.pods.filter((p) => p.clusterId === this.clusterId && (ns === 'all' || p.namespace === ns) && p.name.startsWith(prefix));
    if (!pods.length) return { output: `no pods match ${prefix || '*'} in namespace ${ns}` };
    const lines = [];
    for (const pod of pods.slice(0, 4)) {
      for (const l of (this.state.logs[pod.id] || []).slice(-2)) lines.push(`${ANSI.cyan}${pod.name}${ANSI.reset} ${l.message}`);
    }
    return { output: lines.join('\n'), follow: true };
  }

  crictl(args) {
    const sub = args[0];
    const state = this.state;
    if (sub === 'ps') return { output: table(['CONTAINER', 'IMAGE', 'CREATED', 'STATE', 'NAME'], state.pods.slice(0, 10).map((p) => [hashString(p.id).toString(16).slice(0, 12), p.containers[0].image, age(state, p.startedAt), p.ready ? 'Running' : 'Exited', p.name])) };
    if (sub === 'pods') return { output: table(['POD ID', 'NAME', 'NAMESPACE', 'STATE', 'CREATED'], state.pods.slice(0, 10).map((p) => [hashString(p.id).toString(16).slice(0, 12), p.name, p.namespace, p.phase, age(state, p.startedAt)])) };
    if (sub === 'images') return { output: table(['IMAGE', 'TAG', 'SIZE'], state.images.slice(0, 10).map((i) => [i.repo, i.tag, `${Math.round(i.size / 1e6)}MB`])) };
    if (sub === 'logs') { const pod = findPod(state, args[1] || '', this.clusterId, this.namespace); return { output: pod ? (state.logs[pod.id] || []).slice(-12).map((l) => l.message).join('\n') : `no such pod: ${args[1]}` }; }
    if (sub === 'inspect') { const pod = findPod(state, args[1] || '', this.clusterId, this.namespace); return { output: pod ? JSON.stringify({ status: { id: pod.id, state: pod.ready ? 'CONTAINER_RUNNING' : 'CONTAINER_EXITED', exitCode: pod.health.lastExitCode, restartCount: pod.restarts, reason: pod.reason } }, null, 2) : `no such pod: ${args[1]}` }; }
    return { output: 'Usage: crictl ps|pods|images|logs|inspect' };
  }

  journalctl(args) {
    const unitIdx = args.indexOf('-u');
    const unit = unitIdx >= 0 ? args[unitIdx + 1] : 'kubelet';
    const node = this.state.nodes.find((n) => n.clusterId === this.clusterId);
    return { output: `${this.state.clock} vela-node systemd[1]: Starting ${unit}...\n${this.state.clock} vela-node ${unit}[1421]: ${node?.status === 'Ready' ? 'kubelet is healthy' : 'kubelet is not ready'}\n${this.state.clock} vela-node ${unit}[1421]: node ${node?.name} conditions: Ready=${node?.status === 'Ready'}, DiskPressure=${node?.diskPressure}` };
  }

  systemctl(args) {
    const unit = args[1] || 'kubelet';
    return { output: `● ${unit}.service - ${unit}\n     Loaded: loaded (/lib/systemd/system/${unit}.service; enabled; preset: enabled)\n     Active: active (running) since ${this.state.seedTime}\n       Docs: https://kubernetes.io/docs/\n   Main PID: 1421 (${unit})\n      Tasks: 42\n     Memory: 184.2M\n        CPU: 12min 42.118s\n     CGroup: /system.slice/${unit}.service` };
  }

  man(topic) {
    if (topic === 'kubectl') return { output: this.help() };
    return { output: `No manual entry for ${topic || 'that'}. Try \`help\`.` };
  }

  follow(line, write) {
    const isLogs = line.includes('logs') || line.includes('stern');
    const isWatch = line.includes('--watch') || line.includes('-w') || line.startsWith('watch ');
    let count = 0;
    const tick = async () => {
      count += 1;
      if (isLogs) {
        const pod = this.state.pods.find((p) => p.clusterId === this.clusterId && p.ready);
        if (pod) {
          const messages = [
            `GET /v1/health 200 ${2 + count}ms trace=${hashString(pod.id + count).toString(16).slice(0, 8)}`,
            `INFO request completed status=200 duration=${8 + count * 3}ms`,
            `otel export ok spans=${3 + count}`,
          ];
          write(`\r\n${ANSI.dim}${new Date().toISOString().slice(11, 19)}${ANSI.reset} ${messages[count % messages.length]}`);
        }
      } else if (isWatch) {
        const res = await this.runSingle(line.replace(/^watch\s+/, ''));
        write(`\r\n${ANSI.clear || ''}${ANSI.dim}— watch tick ${count} —${ANSI.reset}\r\n${res.output}`);
      }
    };
    const id = setInterval(tick, 2600);
    this.followStop = () => clearInterval(id);
    return () => {
      clearInterval(id);
      this.followStop = null;
    };
  }
}

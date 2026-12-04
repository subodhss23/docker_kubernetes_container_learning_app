'use client';

import { useEffect, useRef, useState } from 'react';
import '@xterm/xterm/css/xterm.css';
import { useSim } from '@/components/sim/SimProvider';
import { Shell } from '@/lib/shell/shell';

const WELCOME = [
  '\x1b[38;5;107m  ███████╗████████╗███████╗██╗   ██╗███████╗██████╗  ██████╗ ██████╗ ███████╗\x1b[0m',
  '\x1b[38;5;107m  ██╔════╝╚══██╔══╝██╔════╝██║   ██║██╔════╝██╔══██╗██╔═══██╗██╔══██╗██╔════╝\x1b[0m',
  '\x1b[38;5;107m  ███████╗   ██║   █████╗  ██║   ██║█████╗  ██║  ██║██║   ██║██████╔╝█████╗  \x1b[0m',
  '\x1b[38;5;107m  ╚════██║   ██║   ██╔══╝  ╚██╗ ██╔╝██╔══╝  ██║  ██║██║   ██║██╔══██╗██╔══╝  \x1b[0m',
  '\x1b[38;5;107m  ███████║   ██║   ███████╗ ╚████╔╝ ███████╗██████╔╝╚██████╔╝██║  ██║███████╗\x1b[0m',
  '\x1b[38;5;107m  ╚══════╝   ╚═╝   ╚══════╝  ╚═══╝  ╚══════╝╚═════╝  ╚═════╝ ╚═╝  ╚═╝╚══════╝\x1b[0m',
  '',
  '\x1b[38;5;109m  simulated cluster · no host execution · the commands are real to the model\x1b[0m',
  '',
];

const THEME = {
  background: '#0a0e0c',
  foreground: '#c6d2c9',
  cursor: '#c8f169',
  cursorAccent: '#0a0e0c',
  selectionBackground: 'rgba(200, 241, 105, 0.22)',
  black: '#0a0e0c',
  red: '#ff6f61',
  green: '#c8f169',
  yellow: '#f2b84b',
  blue: '#7cc7e8',
  magenta: '#c6a4f0',
  cyan: '#7cc7e8',
  white: '#ecf0e9',
  brightBlack: '#738077',
  brightRed: '#ff8b80',
  brightGreen: '#d6f88a',
  brightYellow: '#ffd479',
  brightBlue: '#a4dcf2',
  brightMagenta: '#dcc3ff',
  brightCyan: '#a4dcf2',
  brightWhite: '#ffffff',
};

export default function Terminal({ initialContext = {}, compact = false, onCommand, height }) {
  const sim = useSim();
  const hostRef = useRef(null);
  const termRef = useRef(null);
  const fitRef = useRef(null);
  const shellRef = useRef(null);
  const lineRef = useRef('');
  const historyRef = useRef([]);
  const historyIndexRef = useRef(-1);
  const stateRef = useRef(sim.state);
  const readyRef = useRef(false);
  const submitRef = useRef(null);
  const ctrlCRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  const [fontSize, setFontSize] = useState(compact ? 11.5 : 12.5);

  stateRef.current = sim.state;

  useEffect(() => {
    let disposed = false;
    let term;
    let fit;
    let resizeObserver;
    async function boot() {
      const [{ Terminal: XTerm }, { FitAddon }] = await Promise.all([import('@xterm/xterm'), import('@xterm/addon-fit')]);
      if (disposed || !hostRef.current) return;
      term = new XTerm({
        theme: THEME,
        fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
        fontSize,
        lineHeight: 1.35,
        cursorBlink: true,
        cursorStyle: 'bar',
        scrollback: 2500,
        allowTransparency: true,
        convertEol: true,
        screenReaderMode: false,
      });
      fit = new FitAddon();
      term.loadAddon(fit);
      term.open(hostRef.current);
      fit.fit();
      termRef.current = term;
      fitRef.current = fit;
      readyRef.current = true;
      setMounted(true);

      const shell = new Shell({
        getState: () => stateRef.current,
        apply: (action) => sim.apply(action),
        getHistory: () => historyRef.current,
      });
      shell.namespace = initialContext.namespace || stateRef.current?.activeNamespace || 'default';
      if (initialContext.clusterId && stateRef.current?.clusters?.some((c) => c.id === initialContext.clusterId)) {
        const next = sim.apply({ type: 'SET_CLUSTER', clusterId: initialContext.clusterId });
        if (next) stateRef.current = next;
        shell.namespace = initialContext.namespace || shell.namespace;
      }
      shellRef.current = shell;
      const clusterLabel = initialContext.clusterId || stateRef.current.activeClusterId;

      const narrow = typeof window !== 'undefined' && window.innerWidth < 760;
      if (compact || narrow) {
        term.write('\x1b[38;5;109m  STEVEDORE simulated shell · no host execution\x1b[0m\r\n');
      } else {
        term.write(WELCOME.join('\r\n') + '\r\n');
      }
      term.write(`\x1b[38;5;109m  cluster ${clusterLabel} · namespace ${shell.namespace} · ${stateRef.current.clock}\x1b[0m\r\n`);
      term.write('\x1b[38;5;109m  type `help` for commands. tab completes. ⌘K opens the palette.\x1b[0m\r\n\r\n');
      writePrompt();

      function writePrompt() {
        if (termRef.current) termRef.current.write(`\r\n${shell.prompt()}`);
      }

      let stopFollow = null;
      async function submitLine() {
        const line = lineRef.current;
        lineRef.current = '';
        term.write('\r\n');
        if (!line.trim()) {
          writePrompt();
          return;
        }
        historyRef.current = [...historyRef.current.slice(-249), line];
        historyIndexRef.current = historyRef.current.length;
        sim.pushHistory(line);
        onCommand?.(line);
        try {
          const result = await shell.exec(line);
          if (result.clear) {
            term.clear();
            term.write('\x1b[38;5;109m  screen cleared. the pager is still fake.\x1b[0m\r\n');
            writePrompt();
            return;
          }
          if (result.output) {
            const lines = String(result.output).split('\n');
            for (const outLine of lines) term.write(`${outLine}\r\n`);
          }
          if (result.exit) {
            term.write('\x1b[38;5;109m  session closed. reload to start another.\x1b[0m\r\n');
            return;
          }
          writePrompt();
          if (result.follow || result.watch) {
            term.write('\x1b[38;5;109m  streaming simulated output. Ctrl+C to stop.\x1b[0m\r\n');
            stopFollow = shell.follow(line, (chunk) => term.write(chunk));
          }
        } catch (error) {
          term.write(`\x1b[31mshell: ${error.message}\x1b[0m\r\n`);
          writePrompt();
        }
      }
      function ctrlC() {
        if (stopFollow) {
          stopFollow();
          stopFollow = null;
        }
        term.write('^C');
        lineRef.current = '';
        writePrompt();
      }
      submitRef.current = submitLine;
      ctrlCRef.current = ctrlC;

      term.onData(async (data) => {
        if (!readyRef.current) return;
        if (data === '\r') {
          await submitLine();
          return;
        }
        if (data === '\u007f') {
          if (lineRef.current.length) {
            lineRef.current = lineRef.current.slice(0, -1);
            term.write('\b \b');
          }
          return;
        }
        if (data === '\t') {
          const candidates = shell.complete(lineRef.current);
          if (candidates.length === 1) {
            const prefix = lineRef.current.slice(0, lineRef.current.lastIndexOf(' ') + 1);
            const currentWord = lineRef.current.slice(lineRef.current.lastIndexOf(' ') + 1);
            const completion = candidates[0];
            const rest = completion.slice(currentWord.length);
            lineRef.current = `${prefix}${completion}`;
            term.write(rest);
          } else if (candidates.length > 1) {
            term.write('\r\n');
            term.write(candidates.map((c) => `\x1b[38;5;107m${c}\x1b[0m`).join('  ') + '\r\n');
            term.write(shell.prompt() + lineRef.current);
          }
          return;
        }
        if (data === '\u0003') {
          ctrlC();
          return;
        }
        if (data === '\u000c') {
          term.clear();
          term.write(shell.prompt() + lineRef.current);
          return;
        }
        if (data === '\u001b[A' || data === '\u001b[B') {
          const up = data === '\u001b[A';
          if (!historyRef.current.length) return;
          if (historyIndexRef.current === -1) historyIndexRef.current = historyRef.current.length;
          historyIndexRef.current = Math.max(0, Math.min(historyRef.current.length, historyIndexRef.current + (up ? -1 : 1)));
          const selected = historyRef.current[historyIndexRef.current] || '';
          term.write(`\r\x1b[2K${shell.prompt()}${selected}`);
          lineRef.current = selected;
          return;
        }
        if (data === '\u001b[D' || data === '\u001b[C' || data === '\u001b[H' || data === '\u001b[F') {
          return;
        }
        if (data >= ' ' || data === '\t') {
          lineRef.current += data;
          term.write(data);
        }
      });

      resizeObserver = new ResizeObserver(() => {
        try {
          fit.fit();
        } catch {}
      });
      resizeObserver.observe(hostRef.current);
    }
    boot();
    return () => {
      disposed = true;
      readyRef.current = false;
      shellRef.current?.followStop?.();
      resizeObserver?.disconnect();
      try {
        term?.dispose();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!termRef.current) return;
    termRef.current.options.fontSize = fontSize;
    try {
      fitRef.current?.fit();
    } catch {}
  }, [fontSize]);

  function send(data) {
    if (!termRef.current) return;
    if (data === '\r') {
      submitRef.current?.();
      return;
    }
    if (data === '\u0003') {
      ctrlCRef.current?.();
      return;
    }
    if (data === '\t') {
      const shell = shellRef.current;
      const candidates = shell?.complete(lineRef.current) || [];
      if (candidates.length === 1) {
        const prefix = lineRef.current.slice(0, lineRef.current.lastIndexOf(' ') + 1);
        const currentWord = lineRef.current.slice(lineRef.current.lastIndexOf(' ') + 1);
        const rest = candidates[0].slice(currentWord.length);
        lineRef.current = `${prefix}${candidates[0]}`;
        termRef.current.write(rest);
      }
      return;
    }
    if (data === '\u000c') {
      termRef.current.clear();
      termRef.current.write(shellRef.current?.prompt() + lineRef.current);
      return;
    }
    lineRef.current += data;
    termRef.current.write(data);
  }

  return (
    <div className={`terminal-frame ${compact ? 'compact' : ''}`} style={height ? { height } : undefined}>
      <div className="terminal-bar">
        <span className="terminal-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="mono terminal-title">sre@stevedore · {sim.state.activeClusterId} · simulated</span>
        <span className="terminal-spacer" />
        <span className="mono tiny dim">{sim.state.clock.slice(11, 19)} UTC</span>
        <button className="copy-btn" onClick={() => setFontSize((s) => Math.max(10, s - 0.5))} aria-label="Decrease font size">A−</button>
        <button className="copy-btn" onClick={() => setFontSize((s) => Math.min(18, s + 0.5))} aria-label="Increase font size">A+</button>
      </div>
      <div className="terminal-host" ref={hostRef} aria-label="Simulated interactive terminal" />
      {mounted ? null : <div className="terminal-loading mono">booting shell…</div>}
      <div className="terminal-mobile-keys" aria-label="Terminal keys">
        <button onClick={() => send('\t')}>Tab</button>
        <button onClick={() => send('\u0003')}>Ctrl+C</button>
        <button onClick={() => send('\u001b')}>Esc</button>
        <button onClick={() => send('|')}>|</button>
        <button onClick={() => send(' ')}>Space</button>
        <button onClick={() => send('\r')} className="key-enter">Enter ↵</button>
        <button onClick={() => send('\u000c')}>Clear</button>
      </div>
    </div>
  );
}

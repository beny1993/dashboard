import { paneScreenCopy, type PaneScreenCopy } from './pane-screen-copy';
import { type FromHost, type SpawnRequest, type Survivor, type ToHost } from './pane-host-protocol';
import { foregroundName, type PaneShell } from './pane-shell';
import { failureText } from '../../shared/errors/failure';

// The pane host's half: the shells themselves, kept running whether or not an app is connected. One
// app at a time; pane-host-entry.ts is the socket around it.
type Spawn = (request: SpawnRequest) => PaneShell;

type Entry = { shell: PaneShell; request: SpawnRequest; copy: PaneScreenCopy; foreground: string };

// `sent` runs once the message has left for the app, so a host about to exit says its last word first.
type Sender = (message: FromHost, sent?: () => void) => void;

// Whether the host has no reason left to run (panes-decision-3): it holds no shell, and either no app is
// connected to keep it for, or a spawn in it has failed. A host whose spawns
// fail may run a node-pty or an environment a fresh one would not, and nothing is lost by its going;
// the app reaches it again, which starts this build's.
export function hostLeaves(shells: number, connected: boolean, spawnFailed: boolean): boolean {
  return shells === 0 && (!connected || spawnFailed);
}

// `build` is the host's build stamp, told to each app arriving (host-build.ts).
export function paneHostServer(spawn: Spawn, idle: () => void, build?: string) {
  const entries = new Map<string, Entry>();
  let send: Sender | null = null;
  // Set once a failed spawn has decided the host goes: what arrives after is for the host after it.
  let leaving = false;
  // A spawn in it has failed: the host goes once it holds no shell, the last one ending after the
  // failure, or under a later app, included. Each arriving app is told it in `panes`, since the app
  // reads a close as the host leaving only after a failure (pane-host-client.ts's leftEmpty).
  let failed = false;

  // A shell's exit, or a spawn's 127, told to the app; the host goes after it once it has no reason
  // left to run.
  function ended(exit: FromHost): void {
    leaving = hostLeaves(entries.size, send !== null, failed);
    if (send === null) {
      if (leaving) idle();
      return;
    }
    send(exit, leaving ? idle : undefined);
  }

  function start(request: SpawnRequest): void {
    // A spawn for a key that is still running replaces it. The app kills a pane's shell before it
    // starts the next in the same pane, and that kill's exit arrives after this: the check on every
    // event below drops it, so the new shell is not reported dead the moment it starts.
    const old = entries.get(request.key);
    entries.delete(request.key);
    try {
      old?.shell.kill();
    } catch {
      // Already gone.
    }
    let shell: PaneShell;
    try {
      shell = spawn(request);
    } catch (error: unknown) {
      // The same exit a shell that could not be found gives, as the app answered it before the host,
      // with the spawn's own error, which the app logs as why the pane never started.
      failed = true;
      ended({ type: 'exit', key: request.key, code: 127, unstarted: failureText(error) });
      return;
    }
    const entry: Entry = { shell, request, copy: paneScreenCopy(() => shell), foreground: '' };
    entries.set(request.key, entry);
    send?.({ type: 'spawned', key: request.key, pid: shell.pid });
    shell.onData((data) => {
      if (entries.get(request.key) !== entry) return;
      entry.copy.push(data);
      send?.({ type: 'data', key: request.key, data });
    });
    shell.onExit(({ exitCode, signal }) => {
      if (entries.get(request.key) !== entry) return;
      entries.delete(request.key);
      ended({ type: 'exit', key: request.key, code: exitCode, signal });
    });
  }

  return {
    // An app arriving is told every shell still running, then hears everything after.
    connect(sender: Sender, proof?: string): void {
      send = sender;
      const panes: Survivor[] = [...entries].map(([key, { shell, request, copy }]) => ({
        key, pid: shell.pid, file: request.file, args: request.args, cwd: request.cwd,
        cols: shell.cols, rows: shell.rows, foreground: foregroundName(shell) ?? '', screen: copy.replay(),
        unit: request.scope?.unit ?? undefined,
      }));
      sender({ type: 'panes', panes, proof, build, spawnFailed: failed || undefined });
    },
    // The app went: quit, a crash, a restart. The shells stay. A host with nothing left to keep has no
    // reason to stay up, and the next app starts its own.
    disconnect(): void {
      send = null;
      // A pause is the app's window asking to draw first (output-pauses.ts). With the app gone nothing
      // will ask to resume, and a paused shell would block on its next write until the next launch.
      for (const { shell } of entries.values()) shell.resume();
      if (hostLeaves(entries.size, false, false)) idle();
    },
    receive(message: ToHost): void {
      if (leaving || message.type === 'hello') return;
      if (message.type === 'spawn') return start(message);
      const shell = entries.get(message.key)?.shell;
      if (message.type === 'write') shell?.write(message.data);
      if (message.type === 'resize') shell?.resize(message.cols, message.rows);
      if (message.type === 'kill') shell?.kill();
      if (message.type === 'pause') shell?.pause();
      if (message.type === 'resume') shell?.resume();
    },
    // What is in the foreground of each pane, sent when it changes. The app reads it synchronously
    // (pane-shells.ts's foregroundOf), so it has to be there already when asked.
    // ponytail: polled, so a reading can be one tick stale; push from the data event if a ship ever races it.
    pollForeground(): void {
      if (send === null) return;
      for (const [key, entry] of entries) {
        const name = foregroundName(entry.shell) ?? '';
        if (name === entry.foreground) continue;
        entry.foreground = name;
        send?.({ type: 'foreground', key, name });
      }
    },
  };
}

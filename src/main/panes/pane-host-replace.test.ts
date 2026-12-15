import net from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { paneHost } from './pane-host-client';
import { paneHostAddress, paneKey, prepareHostSocket } from './pane-host-protocol';
import { acceptApps } from './host-socket';
import { paneHostServer } from './pane-host-server';
import type { PaneShell, ShellExit } from './pane-shell';
import { temporaryFolder } from '../testing/temporary-folder';

// A pane host of another build met at launch (panes-decision-3), over a real socket: the old host
// is a server given another build stamp, or none, and the app's launch starts this build's.

// A shell that ends when it is killed, as a real one does on its hangup, unless it is `stubborn`.
function endingShell(pid: number, stubborn: boolean): PaneShell {
  const exits: ((event: { exitCode: number }) => void)[] = [];
  return {
    pid, process: 'zsh', cols: 80, rows: 24,
    write: () => undefined, resize: () => undefined, pause: () => undefined, resume: () => undefined,
    kill: () => { if (!stubborn) setImmediate(() => exits.forEach((listener) => listener({ exitCode: 0 }))); },
    onData: () => undefined,
    onExit: (listener) => exits.push(listener),
  };
}

const servers: net.Server[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

// A host listening at `socketPath` that stops listening when it would exit, as pane-host-entry.ts's does.
function startHost(socketPath: string, build: string | undefined, keys: string[] = [], stubborn = false): void {
  prepareHostSocket(process.platform, socketPath);
  const listener = net.createServer();
  const connections: net.Socket[] = [];
  const host = paneHostServer(() => endingShell(100, stubborn), () => {
    listener.close();
    for (const socket of connections) socket.destroy();
  }, build);
  for (const key of keys) host.receive({ type: 'spawn', key, file: '/bin/zsh', args: [], cwd: '/work', env: {}, cols: 80, rows: 24 });
  const accept = acceptApps(host);
  listener.on('connection', (socket) => {
    connections.push(socket);
    accept(socket);
  });
  listener.listen(socketPath);
  servers.push(listener);
}

function socketOf(): string {
  return paneHostAddress(process.platform, temporaryFolder('pane-host-replace-'))?.socket ?? '';
}

describe('a pane host of another build', () => {
  it('is replaced quietly at launch when it holds no shells, a host too old to say its build included', async () => {
    const socketPath = socketOf();
    startHost(socketPath, undefined);
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => startHost(socketPath, 'new'), lost: (message) => lost.push(message) });
    await client.ready;
    expect(client.holds()).toBe(true);
    expect(client.runsOlderBuild()).toBe(false);
    expect(lost).toEqual([]);
  });

  it('is kept for the shells it holds, and replaced on asking, ending them', async () => {
    const socketPath = socketOf();
    const key = paneKey('/project', 1);
    startHost(socketPath, 'old', [key]);
    let launched = 0;
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { launched += 1; startHost(socketPath, 'new'); }, lost: (message) => lost.push(message) });
    await client.ready;
    expect(client.runsOlderBuild()).toBe(true);
    const [{ shell }] = client.adopt('/project');
    const exited = new Promise<ShellExit>((resolve) => shell.onExit(resolve));
    expect(await client.replace()).toBe(true);
    expect(await exited).toMatchObject({ exitCode: 1, lost: 'it ran an older version and was replaced, so every pane it ran has ended' });
    expect(launched).toBe(1);
    expect(client.runsOlderBuild()).toBe(false);
    expect(client.liveKeys()).toEqual([]);
    expect(lost).toEqual([]);
  });

  it('is connected to again, still older, when a shell outlives its kill and holds it up', async () => {
    const socketPath = socketOf();
    startHost(socketPath, 'old', [paneKey('/project', 1)], true);
    const client = paneHost({ socket: socketPath, build: 'new', connectTries: 2, launch: () => undefined, lost: () => undefined });
    await client.ready;
    expect(await client.replace()).toBe(false);
    expect(client.runsOlderBuild()).toBe(true);
    expect(client.holds()).toBe(true);
  });

  it('is adopted when it is this build', async () => {
    const socketPath = socketOf();
    startHost(socketPath, 'new', [paneKey('/project', 1)]);
    let launched = 0;
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { launched += 1; }, lost: () => undefined });
    await client.ready;
    expect(client.runsOlderBuild()).toBe(false);
    expect(client.liveKeys()).toEqual([paneKey('/project', 1)]);
    expect(launched).toBe(0);
  });
});

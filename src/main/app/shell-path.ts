import { execFile, execFileSync } from 'node:child_process';
import { readWithCoolDown } from './read-once';

// The PATH a pane's shell builds from its startup files, which the app itself never read when it was
// started from a launcher: without it a hook running `node`, an MCP server started with `npx` or a
// worktree's `pnpm install` works typed in a pane and not from the app. An interactive shell may print
// a banner first, so the PATH is the last line; anything that goes wrong leaves the app's own. A
// relative entry (`./node_modules/.bin`) is dropped: main runs git in a project's folder, and a repo
// shipping its own `git` there would be run by the board sync with nothing typed.
export function pathFromShell(output: string, fallback: string): string {
  return absoluteEntries(lastLine(output)) || fallback;
}

function absoluteEntries(searchPath: string): string {
  return searchPath.split(':').filter((entry) => entry.startsWith('/')).join(':');
}

function lastLine(output: string): string {
  return output.split('\n').pop()?.trim() ?? '';
}

// The shell whose startup files are read, or none: Windows has no POSIX shell to ask.
function loginShell(): string | undefined {
  return process.platform === 'win32' ? undefined : process.env.SHELL || undefined;
}

const LOGIN_SHELL_TIMEOUT_MS = 5000;

function printArguments(variable: string): string[] {
  return ['-ilc', `printf %s "$${variable}"`];
}

// The PATH a read found: ok when the shell answered, else the app's own and why the shell did not.
export type ShellPath = { ok: boolean; path: string; failure?: string };

// Windows has no shell to ask, and its own PATH is the answer, not a fallback.
function loginShellPath(): Promise<ShellPath> {
  const fallback = process.env.PATH ?? '';
  const shell = loginShell();
  if (shell === undefined) return Promise.resolve({ ok: true, path: fallback });
  return new Promise((resolve) => {
    execFile(shell, printArguments('PATH'), { timeout: LOGIN_SHELL_TIMEOUT_MS, encoding: 'utf8' }, (error, output) => {
      resolve(error ? { ok: false, path: fallback, failure: `${shell}: ${error.message}` } : { ok: true, path: pathFromShell(output, fallback) });
    });
  });
}

// The login shell's PATH for the whole app ($SHELL's, which may not be the shell settings.shellCommand
// gives the panes: the app has no other login shell to ask before any pane is open). Kept once the
// shell answers. A read that timed out or failed is read again, or a slow rc on a cold first launch
// would leave gh off the PATH until a restart, but behind the callers and at most once a minute: they
// get the app's own at once, where waiting five seconds each made every git call of a board sync
// wait on a shell that never answers. Every gh, glab and git call from main, a Claude session and a
// worktree's install share it, so a tool one finds the others find.
const RETRY_COOL_DOWN_MS = 60_000;
export const loginShellPathRead = readWithCoolDown(loginShellPath, RETRY_COOL_DOWN_MS);
export const loginShellSearchPath = async (): Promise<string> => (await loginShellPathRead()).path;

// The same for main's programs (git.ts's runProgramsOn), saying when it fell back to the app's own:
// once per run of failures, not for every gh call while the shell keeps failing.
export function reportingFallback(read: () => Promise<ShellPath>, warn: (message: string) => void): () => Promise<string> {
  let warned = false;
  return async () => {
    const answer = await read();
    if (!answer.ok && !warned) warn(`the login shell's PATH was not read, programs run on the app's own: ${answer.failure ?? ''}`);
    warned = !answer.ok;
    return answer.path;
  };
}

// One variable as the login shell sets it, waited for: for a value every spawn needs that is read once
// at launch, before anything is spawned (ssh-agent.ts), by a shell started with `environment`. Nothing
// when there is no shell or it prints nothing. A shell whose rc leaves a background job holding stdout
// times out though it printed the value, so what it printed is still read; the caller checks it.
export function loginShellValue(variable: string, environment: NodeJS.ProcessEnv): string | undefined {
  const shell = loginShell();
  if (shell === undefined) return undefined;
  try {
    const output = execFileSync(shell, printArguments(variable), {
      timeout: LOGIN_SHELL_TIMEOUT_MS, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: environment,
    });
    return lastLine(output) || undefined;
  } catch (error) {
    return lastLine((error as { stdout?: string }).stdout ?? '') || undefined;
  }
}

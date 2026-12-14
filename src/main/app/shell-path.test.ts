import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loginShellValue, pathFromShell, reportingFallback, type ShellPath } from './shell-path';
import { posixCommandsSuite } from '../testing/windows-skips';

describe('pathFromShell', () => {
  it('takes the last line, past whatever the shell printed on start', () => {
    expect(pathFromShell('Welcome back\n/home/me/.nvm/bin:/usr/bin', '/usr/bin')).toBe('/home/me/.nvm/bin:/usr/bin');
  });
  it('keeps the app\'s own when the shell said nothing', () => expect(pathFromShell('', '/usr/bin')).toBe('/usr/bin'));
});

posixCommandsSuite('loginShellValue', () => {
  const shell = process.env.SHELL;
  beforeEach(() => {
    process.env.SHELL = '/bin/sh';
    process.env.DASHBOARD_PROBE = '/tmp/own';
  });
  afterEach(() => {
    process.env.SHELL = shell;
    delete process.env.DASHBOARD_PROBE;
  });
  it('starts the shell with the environment given, not the app\'s', () => {
    expect(loginShellValue('DASHBOARD_PROBE', { ...process.env, DASHBOARD_PROBE: '/tmp/x' })).toBe('/tmp/x');
  });
  it('leaves an undefined entry out of the shell\'s environment', () => {
    expect(loginShellValue('DASHBOARD_PROBE', { ...process.env, DASHBOARD_PROBE: undefined })).toBeUndefined();
  });
});

describe('pathFromShell entries', () => {
  it('drops relative entries, so a project\'s own folder is never searched', () => {
    expect(pathFromShell('./node_modules/.bin:/opt/homebrew/bin:bin:/usr/bin', '/usr/bin')).toBe('/opt/homebrew/bin:/usr/bin');
  });
});

describe('reportingFallback', () => {
  it('warns once per run of failed reads, and again after one that answered', async () => {
    const answers: ShellPath[] = [
      { ok: false, path: '/usr/bin', failure: 'timed out' }, { ok: false, path: '/usr/bin' },
      { ok: true, path: '/opt/homebrew/bin' }, { ok: false, path: '/usr/bin', failure: 'gone' },
    ];
    const warned: string[] = [];
    const read = reportingFallback(() => Promise.resolve(answers.shift() as ShellPath), (message) => warned.push(message));
    expect([await read(), await read(), await read(), await read()]).toEqual(['/usr/bin', '/usr/bin', '/opt/homebrew/bin', '/usr/bin']);
    expect(warned).toHaveLength(2);
    expect(warned[0]).toContain('timed out');
  });
});

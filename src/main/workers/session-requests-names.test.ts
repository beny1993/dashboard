import { describe, expect, it } from 'vitest';
import { readyRequests, project } from './session-requests-fixture';

// What main called a pane it started work in, as pane list prints it and a run hands it on.
describe('a worker pane\'s name', () => {
  it('labels a pane in pane list with the name main gave it', async () => {
    const { ports } = project({ taskNameOf: (id) => (id === '2:1' ? 'Fix the login' : undefined) });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    const lines = (await answer({ directory: '/work/api', args: ['list'] })).output.split('\n');
    expect(lines[1].split('\t')[1]).toBe('Fix the login · terminal 2');
    expect(lines[0].split('\t')[1]).toBe('main');
  });

  it('hands --name to the start', async () => {
    const started: (string | null)[] = [];
    const { ports } = project({ startWorker: async (_id, start) => { started.push(start.name ?? null); return { output: 'started' }; } });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', '--name', 'cache study', 'research the cache'] });
    expect(started).toEqual(['cache study']);
  });

  it('hands pane start\'s --name through the pool to the start, cleaned where it enters', async () => {
    const started: (string | null)[] = [];
    const { ports } = project({ startWorker: async (_id, start) => { started.push(start.name ?? null); return { output: 'started' }; } });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['start', '--name', 'cache\tstudy', 'research the cache'] });
    expect(started).toEqual(['cache study']);
  });

  it('says in the workers popup what the pane is about by its name, over the prompt\'s words', async () => {
    const { ports } = project({ taskNameOf: (id) => (id === '2:1' ? 'cache study' : undefined) });
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'research the cache'] });
    expect(answer.workers()).toMatchObject([{ id: '2:1', about: 'cache study' }]);
  });
});

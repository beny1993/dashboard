import type { HostReplace } from '../../panes/pane-host-client';
import { action } from '../action';
import { counted } from '../pane/reap';

// The pane host of another build, kept at launch for the shells it held, replaced on the person's
// pick in the updates dialog (panes-decision-3): every terminal and running job in it ends, and each
// pane starts again on this version with Enter, as any pane whose shell ended does. A replace that
// fails is answered as a refusal, not thrown, so the dialog prints the sentence rather than
// Electron's wrapper around it (panes-decision-3 says why).

type UpdateTerminalsPorts = {
  // Whether the terminals run on another version than this app.
  older(): boolean;
  replace(): Promise<HostReplace>;
};

export const updateTerminals = action<UpdateTerminalsPorts, Record<string, never>, { output: string }>('update.terminals', {
  words: [],
  input: () => ({}),
  async run(ports) {
    if (!ports.older()) return { refused: 'the terminals already run this version' };
    const result = await ports.replace();
    if (result.outcome === 'no-host') return { refused: 'no pane host came up after the replace: shells die with the app this run' };
    if (result.outcome === 'held-up') {
      return { refused: `some terminals did not stop, so they still run the other version: ${counted(result.survivors)}` };
    }
    return { output: 'the terminals run this version now: Enter in a pane starts its shell again' };
  },
});

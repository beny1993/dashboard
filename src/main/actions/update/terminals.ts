import { action } from '../action';

// The pane host of an older build, kept at launch for the shells it held, replaced on the person's
// pick in the updates dialog (panes-decision-3): every terminal in it ends, and each pane starts again
// on this version with Enter, as any pane whose shell ended does.

type UpdateTerminalsPorts = {
  // Whether the terminals run on an older version than this app.
  older(): boolean;
  // The old host quit and this build's started; false when the old one did not stop.
  replace(): Promise<boolean>;
  // The window told the terminals' version, whichever way it went.
  changed(): void;
};

export const updateTerminals = action<UpdateTerminalsPorts, Record<string, never>, { output: string }>('update.terminals', {
  words: [],
  input: () => ({}),
  async run(ports) {
    if (!ports.older()) return { refused: 'the terminals already run this version' };
    const stopped = await ports.replace();
    ports.changed();
    if (!stopped) return { refused: 'the older terminals did not all stop, so they still run the older version' };
    return { output: 'the terminals run this version now: Enter in a pane starts its shell again' };
  },
});

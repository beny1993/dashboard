import type { ActionEntry } from './actions';

// The window zoom keys, in a file of their own because actions.ts is at its 600-line ceiling; ACTIONS
// spreads them in after the updates row. What they step is zoom.ts's (keys-decision-5).
export const WINDOW_ZOOM_ACTIONS: ActionEntry[] = [
  // The whole window, every screen at once, the way a browser zooms a page. Cmd on the mac and Ctrl
  // elsewhere, as every browser has them. They cost a pane nothing: xterm sends no bytes for Cmd with
  // any key, nor for Ctrl with =, - or 0 (only Ctrl+Shift+- is a control character, ^_). The menu bar
  // holds no View menu, so Electron's own zoom accelerators never fire beside these.
  // Zoom in takes Shift too (shiftToo), so Cmd+Plus, the same key with Shift on a US keyboard, zooms in.
  // A binding names the physical key, not the printed character: on another layout these are the US
  // key positions (docs/keys).
  {
    name: 'window-zoom-in', description: 'Zoom the whole window in',
    group: 'app', scope: 'global',
    action: { kind: 'window-zoom', direction: 'in' }, mac: 'Cmd+=', other: 'Ctrl+=', shiftToo: true,
  },
  {
    name: 'window-zoom-out', description: 'Zoom the whole window out',
    group: 'app', scope: 'global',
    action: { kind: 'window-zoom', direction: 'out' }, mac: 'Cmd+-', other: 'Ctrl+-',
  },
  {
    name: 'window-zoom-reset', description: 'Zoom the whole window back to 100%',
    group: 'app', scope: 'global',
    action: { kind: 'window-zoom', direction: 'reset' }, mac: 'Cmd+0', other: 'Ctrl+0',
  },
];

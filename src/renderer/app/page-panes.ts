import { MAIN_INDEX, paneLabel, paneName } from '../../shared/panes/terminals';
import { questionBell } from '../../shared/panes/waiting';
import type { ManagerPane } from '../../shared/manager/manager';
import { screenReading } from '../manager/pane-reading';
import type { Pane } from '../panes/pane';
import type { Page } from './page';

// A page's panes as its lists read them, out of renderer.ts, which is wiring.

// The terminals and the editor, which rings its bell like any other pane.
export function allPanes(page: Page): Pane[] {
  return page.editor === null ? page.panes : [...page.panes, page.editor];
}

// The same panes with what each is called right now. A pane's name moves — a program sets a title, you
// type one — so it is worked out at the moment something asks rather than kept on the pane, and this is
// the one place the asking happens: the manager's rows, the tab strip's waiting marks, the status bar's
// list and the sentence that refuses to close a project all read it from here.
//
// No branch, which is the one thing the status bar adds for itself: it names a single pane and has the
// room, where these are lists of six.
export function namedPanes(page: Page): (Pane & { name: string })[] {
  return allPanes(page).map((pane) => ({ ...pane, name: paneLabel(pane.index, undefined, paneName(pane)) }));
}

// Main as the lists of panes read it. It is the Claude screen, not a pane, and rings by having a
// question open, so a project whose main is asking is marked on the tab strip, named on the status
// bar and listed on the manager like one whose pane rang. What it prints is the question's title, the
// one line that says what it wants: its screen is not a terminal with a last line of its own.
export function mainEntry(page: Page): ManagerPane[] {
  const chat = page.chat;
  if (chat === null) return [];
  return [{
    index: MAIN_INDEX, name: paneLabel(MAIN_INDEX), bell: questionBell(chat.question() !== null), exited: false,
    ...screenReading(chat),
  }];
}

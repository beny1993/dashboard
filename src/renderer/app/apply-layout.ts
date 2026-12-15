import type { Session } from '../../shared/app/bridge';
import { keepOpen } from '../../shared/panes/pane-arrangement';
import { drawArrangement } from '../panes/pane-arrangement-view';
import { fitPanes } from '../panes/pane';
import { setTypedName, showMode, type Page } from './page';

// Out of renderer.ts, which is at its 600-line ceiling: the restore's last step.
// Each open project's view, focused pane and typed names, as the session has them. By path, not
// position: an entry that failed to open has no page, so the two lists no longer line up and index 3
// would hand project 4's view to project 5.
export function applyLayout(pages: readonly Page[], session: Session): void {
  for (const entry of session.pages) {
    const page = pages.find((candidate) => candidate.project.path === entry.path);
    // A folder that went away while the app was closed comes back as the same dead page it would have
    // become had it gone away mid-run. There is no view on it to restore.
    if (!page || page.project.missing) continue;
    showMode(page, entry.mode);
    page.focused = entry.focused;
    // Only the names you typed come back. A title dies with the program that set it, so a restored
    // pane says nothing until whatever starts in it speaks up.
    for (const pane of page.panes) setTypedName(pane, entry.names[pane.index] ?? pane.typedName);
    // Only the workers open now keep a place and a height: one that did not come back, such as a plain
    // shell gone with a reboot, would hand its height to the next pane given its number.
    page.layout = keepOpen(entry.layout, page.panes.map((pane) => pane.index));
    drawArrangement(page);
    fitPanes(page.panes);
  }
}

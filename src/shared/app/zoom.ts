// The whole window's zoom: the steps the zoom keys walk, and which stored values the settings file may
// hold. Shared because both sides ask: parseSettings reads the file, and the renderer steps from it.

export type ZoomDirection = 'in' | 'out' | 'reset';

// Chrome's own steps, cut at both ends. Under 80% the title row's 80px padding (the `.mac #title` rule
// of chrome.css) shrinks under macOS's traffic lights, which are native and do not zoom; over 200% a
// laptop screen holds one pane.
export const ZOOM_STEPS = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2] as const;

const LEAST = ZOOM_STEPS[0];
const MOST = ZOOM_STEPS[ZOOM_STEPS.length - 1];

// Any factor between the two ends, so a hand-written 1.2 is kept; the keys step from it to the next one.
export function isZoomFactor(value: unknown): value is number {
  return typeof value === 'number' && value >= LEAST && value <= MOST;
}

// How far a factor may sit off a step and still count as on it: a stored 1.1 read back as
// 1.1000000001 is at 110%, and the next step in is 125%, not 110% again.
const ON_STEP = 0.001;

// The next step past the current factor, or the end it is already at. A factor between two steps goes
// to the next one in the direction asked, never back to the one it was nearest.
export function nextZoom(current: number, direction: ZoomDirection): number {
  if (direction === 'reset') return 1;
  if (direction === 'in') return ZOOM_STEPS.find((step) => step > current + ON_STEP) ?? MOST;
  return ZOOM_STEPS.findLast((step) => step < current - ON_STEP) ?? LEAST;
}

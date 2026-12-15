// Which row a pointer names in a list: the row the dragged item would sit above, counted in the list
// as it looks now. The board's columns (`dropCard` in board.ts takes it from here) and the worker list
// (pane-arrangement.ts's moveTo is handed it) both ask it, through drop-marker.ts's rowUnder.
//
// A card is claimed from its middle downwards, so the bottom half of the last card is how you put
// something at the end. Without that, a full column has no empty space left under it to aim at, and
// the last row is the one row a drag could never reach — you would drop a card meaning to put it
// last and watch it land second to last, every time.
//
// It takes the midpoints rather than the cards, because the answer is arithmetic on numbers and
// numbers are what a test can hand it. The view measures; this decides.
//
// The title bar reads it too: `tabDrop` in chrome-bars.ts hands it the tabs' horizontal midpoints and
// the pointer's x, so a change made for cards changes where a dragged tab lands.
export function dropRow(midpoints: readonly number[], pointer: number): number {
  const above = midpoints.findIndex((midpoint) => pointer < midpoint);
  return above === -1 ? midpoints.length : above;
}

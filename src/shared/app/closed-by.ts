// How a viewer was closed: by a key, Escape or the caller's own close, or by a click beside it. A
// viewer that goes back a level on Escape closes outright on the click (afterSheet in chat-agents.ts).
export type ClosedBy = 'key' | 'beside';

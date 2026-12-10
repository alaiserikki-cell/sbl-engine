import "server-only";

/** In-memory store for /r short links and click counts (demo only: resets on server restart). */
type Store = { links: Map<string, string>; clicks: Map<string, number> };
const g = globalThis as unknown as { __sblStore?: Store };
export const store: Store = (g.__sblStore ??= { links: new Map(), clicks: new Map() });

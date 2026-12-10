export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "campaign";

export const shortId = () => Math.random().toString(36).slice(2, 8);

/** Replace {TRACKING_URL} everywhere in an asset's content. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function fillTracking(v: any, url?: string): any {
  const rep = url ?? "{TRACKING_URL}";
  if (typeof v === "string") return v.replaceAll("{TRACKING_URL}", rep);
  if (Array.isArray(v)) return v.map((x) => fillTracking(x, url));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fillTracking(x, url)]));
  return v;
}

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** mulberry32 seeded RNG */
export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function download(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

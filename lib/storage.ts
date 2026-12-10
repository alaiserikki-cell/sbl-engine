import type { Campaign } from "./types";

const KEY = "sbl-campaign-v1";

export function loadCampaign(): Campaign | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Campaign) : null;
  } catch {
    return null;
  }
}

export function saveCampaign(c: Campaign | null) {
  if (!c) localStorage.removeItem(KEY);
  // Never persist in-flight UI state.
  else localStorage.setItem(KEY, JSON.stringify({ ...c, assets: c.assets.map((a) => ({ ...a, busy: undefined })) }));
}

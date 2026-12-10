"use client";

export async function callTask<T>(task: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/claude", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ task, ...payload }),
  });
  const data = await res.json().catch(() => ({ error: "Bad response from server." }));
  if (!res.ok || data.error) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data as T;
}

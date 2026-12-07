import type { DayFile, IndexEntry } from "../types";

// loading 由呼叫端的 pending promise 表示；empty 只會出現在 index（404 或沒有任何日子）。
export type Loaded<T> = { kind: "ok"; value: T } | { kind: "empty" } | { kind: "error"; message: string };

async function getJson(url: string): Promise<{ status: number; body?: unknown } | { error: string }> {
  try {
    const res = await fetch(url);
    if (!res.ok) return { status: res.status };
    return { status: res.status, body: await res.json() };
  } catch (e) {
    return { error: String(e) };
  }
}

export async function fetchIndex(): Promise<Loaded<IndexEntry[]>> {
  const r = await getJson("/data/index.json");
  if ("error" in r) return { kind: "error", message: r.error };
  if (r.status === 404) return { kind: "empty" };
  if (!Array.isArray(r.body)) return { kind: "error", message: `index.json: HTTP ${r.status}` };
  return r.body.length ? { kind: "ok", value: r.body } : { kind: "empty" };
}

export async function fetchDay(id: string): Promise<Loaded<DayFile>> {
  const r = await getJson(`/data/days/${encodeURIComponent(id)}.json`);
  if ("error" in r) return { kind: "error", message: r.error };
  const day = r.body as DayFile | undefined;
  if (!day || !Array.isArray(day.ticks)) return { kind: "error", message: `${id}.json: HTTP ${r.status}` };
  return { kind: "ok", value: day };
}

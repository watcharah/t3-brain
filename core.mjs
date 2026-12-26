import { readFileSync } from "node:fs";
const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" });
let lastSnapshot, lastProviders;
export function snapshot() {
  try {
    const data = JSON.parse(readFileSync("/data/turns.json", "utf8"));
    lastSnapshot = data;
  } catch {}
  if (lastSnapshot?.day === date.format(new Date()))
    return {
      ...lastSnapshot,
      stale: Date.now() - Date.parse(lastSnapshot.updated) > 60000,
    };
  return { rows: [], daily: lastSnapshot?.daily ?? [], stale: true };
}
export function usage() {
  const data = snapshot();
  if (data.stale) throw Error("T3 usage snapshot unavailable or stale");
  // Project and thread titles are for the local dashboard only.
  return data.rows.map(({ context, ...usage }) => usage);
}
export function providers(rows) {
  try {
    lastProviders = JSON.parse(readFileSync("/data/providers.json", "utf8"));
  } catch {}
  const list = [...(lastProviders ?? [])];
  for (const { provider: id } of rows) {
    if (!list.some((p) => p.id === id))
      list.push({ id, name: id, driver: id, historical: true });
  }
  return list;
}

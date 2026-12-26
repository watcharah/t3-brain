import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

export function readTurns(filename, now = new Date()) {
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    db.exec("PRAGMA busy_timeout=2000");
    const day = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Bangkok",
    }).format(now);
    const daily = new Map();
    const end = new Date(day + "T00:00:00+07:00");
    end.setUTCDate(end.getUTCDate() + 1);
    const turns = db
      .prepare(
        `
 SELECT coalesce(a.provider_instance_id,r.provider_instance_id,a.provider) provider,
 t.provider_thread_id session,t.completed_at time, date(t.completed_at,'+7 hours') localDay,
 json_extract(t.payload_json,'$.turnTokenUsage') counts,
 json_extract(r.payload_json,'$.modelSelection.model') model
 FROM orchestration_v2_projection_provider_turns t
 LEFT JOIN orchestration_v2_projection_run_attempts a ON a.attempt_id=t.run_attempt_id
 LEFT JOIN orchestration_v2_projection_runs r ON r.run_id=a.run_id
 WHERE t.completed_at<? ORDER BY t.completed_at DESC
 `,
      )
      .iterate(end.toISOString());
    const sessions = new Map();
    for (const t of turns) {
      const u = JSON.parse(t.counts);
      if (
        !t.provider ||
        !Number.isSafeInteger(u?.inputTokens) ||
        !Number.isSafeInteger(u.outputTokens)
      )
        continue;
      if (!t.localDay) continue;
      if (!daily.has(t.localDay)) daily.set(t.localDay, new Map());
      const group = daily.get(t.localDay);
      const totals = group.get(t.provider) ?? {
        provider: t.provider,
        input: 0,
        output: 0,
        partial: false,
      };
      totals.input += u.inputTokens;
      totals.output += u.outputTokens;
      totals.partial ||= u.usageStatus === "partial";
      group.set(t.provider, totals);
      if (t.localDay !== day) continue;
      const id = createHash("sha256")
        .update(JSON.stringify([t.provider, t.session]))
        .digest("hex")
        .slice(0, 16);
      const row = sessions.get(id) || {
        provider: t.provider,
        id,
        model: u.models?.join(", ") || t.model || t.provider,
        time: t.time,
        input: 0,
        output: 0,
        cache: 0,
        turns: 0,
        partial: false,
      };
      row.input += u.inputTokens;
      row.output += u.outputTokens;
      row.cache += u.cachedInputTokens ?? 0;
      row.turns++;
      row.partial ||= u.usageStatus === "partial";
      sessions.set(id, row);
    }
    return {
      day,
      daily: Array.from(daily, ([date, group]) => ({
        date,
        items: [...group.values()],
      })),
      updated: now.toISOString(),
      rows: [...sessions.values()],
    };
  } finally {
    db.close();
  }
}

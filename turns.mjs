import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

export function readTurns(filename, now = new Date(), archive) {
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    db.exec("PRAGMA busy_timeout=2000; BEGIN");
    const historyTurns = [];
    const links = new Map();
    const day = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Bangkok",
    }).format(now);
    const daily = new Map();
    const end = new Date(day + "T00:00:00+07:00");
    end.setUTCDate(end.getUTCDate() + 1);
    // Look up only today's distinct sessions, keeping historical totals unchanged.
    const context = db.prepare(`
      SELECT p.project_id projectId, p.title projectName, th.title threadTitle,
        CASE WHEN json_valid(p.project_icon_json) THEN
          coalesce(json_extract(p.project_icon_json,'$.emoji'),
                   json_extract(p.project_icon_json,'$.text')) END icon
      FROM orchestration_v2_projection_threads th
      LEFT JOIN projection_projects p ON p.project_id=th.project_id
      WHERE th.thread_id=coalesce(
        (SELECT thread_id FROM orchestration_v2_projection_provider_threads
         WHERE provider_thread_id=?), ?)
    `);
    const turns = db
      .prepare(
        `
 SELECT coalesce(a.provider_instance_id,r.provider_instance_id,a.provider) provider,
 t.provider_turn_id turnId,t.provider_thread_id session,t.thread_id thread,t.completed_at time, date(t.completed_at,'+7 hours') localDay,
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
      const model = u.models?.join(", ") || t.model || t.provider;
      if (archive) historyTurns.push({
        turnId: t.turnId, thread: t.thread, localDay: t.localDay, time: t.time,
        provider: t.provider, model, input: u.inputTokens, output: u.outputTokens,
        cache: u.cachedInputTokens ?? 0, partial: u.usageStatus === "partial",
      });
      if (t.localDay !== day) continue;
      const id = createHash("sha256")
        .update(JSON.stringify([t.provider, t.session]))
        .digest("hex")
        .slice(0, 16);
      links.set(id, t.thread);
      const row = sessions.get(id) || {
        provider: t.provider,
        id,
        context: context.get(t.session, t.thread) ?? null,
        model,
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
    if (archive) {
      const threads = db.prepare(`
        SELECT th.thread_id id, th.title, th.project_id projectId, th.created_at createdAt,
          last.time lastUsed, th.deleted_at deletedAt, p.title projectName, p.deleted_at projectDeletedAt,
          p.project_id IS NOT NULL projectPresent,
          CASE WHEN json_valid(p.project_icon_json) THEN
            coalesce(json_extract(p.project_icon_json,'$.emoji'),
                     json_extract(p.project_icon_json,'$.text')) END icon
        FROM orchestration_v2_projection_threads th
        LEFT JOIN projection_projects p ON p.project_id=th.project_id
        LEFT JOIN (
          SELECT thread_id, max(completed_at) time FROM orchestration_v2_projection_provider_turns
          GROUP BY thread_id
        ) last ON last.thread_id=th.thread_id
      `).all();
      db.exec("COMMIT");
      const history = archive(threads, historyTurns, now.toISOString());
      const saved = new Map(history.map(r => [r.id, r.context]));
      for (const row of sessions.values()) row.context = saved.get(links.get(row.id)) ?? row.context;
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

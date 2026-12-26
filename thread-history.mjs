import { DatabaseSync } from "node:sqlite";
import { dirname } from "node:path";
import { removals } from "./history-removals.mjs";
import { chmodSync } from "node:fs";

// Only the macOS watcher writes this database. The container reads an atomic JSON export.
export function syncHistory(file, threads, turns, providers, observedAt) {
  const db = new DatabaseSync(file);
  try {
    chmodSync(file, 0o600);
    db.exec(`
      PRAGMA busy_timeout=2000;
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS threads (
        id TEXT PRIMARY KEY, title TEXT, projectId TEXT, projectName TEXT, icon TEXT,
        createdAt TEXT, deletedAt TEXT, projectDeletedAt TEXT, lastUsed TEXT
      );
      CREATE TABLE IF NOT EXISTS names (
        id INTEGER PRIMARY KEY, thread TEXT, title TEXT, observedAt TEXT
      );
      CREATE TABLE IF NOT EXISTS usage (
        id TEXT PRIMARY KEY, thread TEXT, day TEXT, time TEXT, provider TEXT,
        providerName TEXT, model TEXT, input INTEGER, output INTEGER, cache INTEGER, partial INTEGER
      );
    `);
    const excluded = removals(dirname(file));
    const purge = [
      db.prepare("DELETE FROM names WHERE thread=?"),
      db.prepare("DELETE FROM usage WHERE thread=?"),
      db.prepare("DELETE FROM threads WHERE id=?"),
    ];
    for (const { id } of db.prepare("SELECT id FROM threads").all()) {
      if (excluded(id)) for (const statement of purge) statement.run(id);
    }
    const prior = db.prepare("SELECT * FROM threads WHERE id=?");
    const save = db.prepare(`
      INSERT INTO threads
      (id,title,projectId,projectName,icon,createdAt,deletedAt,projectDeletedAt,lastUsed)
      VALUES (?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET
        title=excluded.title, projectId=excluded.projectId, projectName=excluded.projectName,
        icon=excluded.icon, deletedAt=excluded.deletedAt, projectDeletedAt=excluded.projectDeletedAt,
        lastUsed=excluded.lastUsed
      WHERE (title,projectId,projectName,icon,deletedAt,projectDeletedAt,lastUsed) IS NOT
            (excluded.title,excluded.projectId,excluded.projectName,excluded.icon,excluded.deletedAt,
             excluded.projectDeletedAt,excluded.lastUsed)
    `);
    const rename = db.prepare("INSERT INTO names(thread,title,observedAt) VALUES(?,?,?)");
    for (const t of threads) {
      if (excluded(t.id)) continue;
      const old = prior.get(t.id);
      const project = old?.projectId === t.projectId ? old : null;
      const title = t.title && t.title !== "Deleted thread" ? t.title : old?.title ?? null;
      if (title && title !== old?.title) rename.run(t.id, title, observedAt);
      const name = t.projectName && t.projectName !== "Deleted project"
        ? t.projectName : project?.projectName ?? null;
      save.run(t.id, title, t.projectId, name, t.icon ?? project?.icon ?? null,
        old?.createdAt ?? t.createdAt, t.deletedAt,
        t.projectPresent ? t.projectDeletedAt : project?.projectDeletedAt ?? null,
        [old?.lastUsed, t.lastUsed].filter(Boolean).sort().at(-1) ?? null);
    }
    const store = db.prepare(`
      INSERT INTO usage VALUES(?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET
        input=excluded.input, output=excluded.output, cache=excluded.cache,
        partial=excluded.partial, time=excluded.time, day=excluded.day,
        model=excluded.model, providerName=coalesce(excluded.providerName,usage.providerName)
      WHERE input!=excluded.input OR output!=excluded.output OR cache!=excluded.cache
        OR partial!=excluded.partial OR time!=excluded.time OR model!=excluded.model
        OR (excluded.providerName IS NOT NULL AND providerName IS NOT excluded.providerName)
    `);
    const labels = new Map(providers.map(p => [p.id, p.name]));
    for (const t of turns) {
      if (excluded(t.thread)) continue;
      store.run(t.turnId, t.thread, t.localDay, t.time, t.provider,
        labels.get(t.provider) ?? null, t.model, t.input, t.output, t.cache, Number(t.partial));
    }
    db.exec("COMMIT");
    const records = new Map();
    for (const t of db.prepare("SELECT * FROM threads").iterate()) {
      records.set(t.id, {
        id: t.id, createdAt: t.createdAt,
        context: {
          projectId: t.projectId, projectName: t.projectName, icon: t.icon,
          threadTitle: t.title, deletedAt: t.deletedAt, projectDeletedAt: t.projectDeletedAt,
        },
        names: [], items: [], input: 0, output: 0, cache: 0, turns: 0, partial: false,
        lastUsed: t.lastUsed,
      });
    }
    for (const { thread, ...name } of db.prepare(
      "SELECT thread,title,observedAt FROM names ORDER BY id"
    ).iterate()) records.get(thread)?.names.push(name);
    for (const { thread, ...item } of db.prepare(`
      SELECT thread, day, provider, coalesce(providerName,provider) providerName, model,
        max(time) time, sum(input) input, sum(output) output, sum(cache) cache,
        count(*) turns, max(partial) partial
      FROM usage GROUP BY thread, day, provider, providerName, model ORDER BY time DESC
    `).iterate()) {
      const r = records.get(thread);
      if (!r) continue;
      r.items.push(item);
      r.lastUsed ??= item.time;
      for (const key of ["input", "output", "cache", "turns"]) r[key] += item[key];
      r.partial ||= Boolean(item.partial);
    }
    return [...records.values()].sort((a,b) =>
      (b.lastUsed || b.createdAt).localeCompare(a.lastUsed || a.createdAt));
  } finally {
    db.close();
  }
}

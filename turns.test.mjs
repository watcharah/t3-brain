import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { readTurns } from "./turns.mjs";
test("Bangkok day, distinct provider instances, missing runs, active turns and cached input", (t) => {
  const dir = mkdtempSync(tmpdir() + "/turns-");
  t.after(() => rmSync(dir, { recursive: true }));
  const file = dir + "/state.sqlite";
  const db = new DatabaseSync(file);
  db.exec(`
create table orchestration_v2_projection_provider_turns(run_attempt_id,provider_thread_id,completed_at,payload_json,provider_turn_id integer primary key,thread_id);
create table orchestration_v2_projection_run_attempts(attempt_id,provider_instance_id,provider,run_id);
create table orchestration_v2_projection_runs(run_id,provider_instance_id,payload_json,thread_id);
create table orchestration_v2_projection_provider_threads(provider_thread_id,thread_id);
create table orchestration_v2_projection_threads(thread_id,project_id,title);
create table projection_projects(project_id,title,project_icon_json);
insert into projection_projects values(1,'Brain','{"kind":"emoji","emoji":"🧠"}');
insert into orchestration_v2_projection_threads values(10,1,'Dashboard');
insert into orchestration_v2_projection_run_attempts values(1,'cursor','cursor',1),(2,'custom','claudeAgent',2);
insert into orchestration_v2_projection_runs values(1,'cursor','{"modelSelection":{"model":"grok"}}',10);
`);
  const insert = db.prepare(
    "insert into orchestration_v2_projection_provider_turns values(?,'same',?,?,null,?)",
  );
  const data = JSON.stringify({
    tokenUsage: { usedTokens: 900 },
    turnTokenUsage: {
      inputTokens: 100,
      cachedInputTokens: 90,
      outputTokens: 5,
    },
  });
  for (const time of [
    "2026-12-25T16:59:59.000Z",
    "2026-12-25T17:00:00.000Z",
    "2026-12-26T16:59:59.000Z",
    "2026-12-26T17:00:00.000Z",
    null,
  ])
    insert.run(1, time, data, 10);
  insert.run(2, "2026-12-26T03:00:00.000Z", data, null);
  db.close();
  const { rows, daily } = readTurns(file, new Date("2026-12-26T00:00:00Z"));
  assert.deepEqual(
    rows.map((r) => [r.provider, r.input + r.output, r.cache, r.turns]),
    [
      ["cursor", 210, 180, 2],
      ["custom", 105, 90, 1],
    ],
  );
  assert.deepEqual(
    daily.map((d) => [
      d.date,
      d.items.map((r) => [r.provider, r.input + r.output]),
    ]),
    [
      [
        "2026-12-26",
        [
          ["cursor", 210],
          ["custom", 105],
        ],
      ],
      ["2026-12-25", [["cursor", 105]]],
    ],
  );
  assert.notEqual(rows[0].id, rows[1].id);
  assert.deepEqual({ ...rows[0].context }, {
    projectId: 1, projectName: "Brain", threadTitle: "Dashboard", icon: "🧠",
  });
  assert.equal(rows[1].context, null);
  const db2 = new DatabaseSync(file);
  db2.exec("insert into orchestration_v2_projection_provider_threads values('same',10)");
  db2.close();
  const linked = readTurns(file, new Date("2026-12-26T00:00:00Z"));
  assert.equal(linked.rows[1].context.projectName, "Brain");
  assert.deepEqual(linked.daily, daily);
});

import { syncHistory } from "./thread-history.mjs";
import { statSync } from "node:fs";

test("archive keeps observed names, deleted projects and daily usage across syncs", (t) => {
  const dir = mkdtempSync(tmpdir() + "/archive-");
  t.after(() => rmSync(dir, { recursive: true }));
  const file = dir + "/threads.sqlite";
  const thread = {
    id: "t", title: "First", projectId: "p", projectName: "Project", projectPresent: 1,
    projectDeletedAt: null, deletedAt: null, createdAt: "2026-12-01T03:00:00Z",
    lastUsed: "2026-12-03T04:00:00Z",
  };
  const usage = {
    turnId: "a", thread: "t", localDay: "2026-12-01", time: "2026-12-01T04:00:00Z",
    provider: "codex", model: "model", input: 100, output: 10, cache: 70, partial: false,
  };
  const turns = [usage, { ...usage, turnId: "b", provider: "other", partial: true,
    localDay: "2026-12-02", time: "2026-12-02T04:00:00Z" }];
  const sync = (threads, data) => syncHistory(file, threads, data,
    [{ id: "codex", name: "Codex" }], new Date().toISOString())[0];
  sync([thread], turns);
  const repeated = sync([thread], turns);
  assert.equal(repeated.turns, 2);
  assert.equal(repeated.names.length, 1);
  assert.equal(repeated.items[1].providerName, "Codex");
  assert.equal(repeated.lastUsed, thread.lastUsed);
  const renamed = { ...thread, title: "Final" };
  sync([renamed], [{ ...usage, input: 120 }]);
  const deletedAt = "2026-12-04T04:00:00Z";
  sync([{ ...thread, title: "Deleted thread", deletedAt,
    projectName: "Deleted project", projectDeletedAt: deletedAt }], []);
  const saved = sync([], []);
  assert.deepEqual(saved.names.map(n => n.title), ["First", "Final"]);
  assert.equal(saved.context.threadTitle, "Final");
  assert.equal(saved.context.projectName, "Project");
  assert.equal(saved.context.deletedAt, deletedAt);
  assert.equal(saved.context.projectDeletedAt, deletedAt);
  assert.equal(saved.input, 220);
  assert.equal(saved.output, 20);
  assert.equal(saved.cache, 140);
  assert.equal(saved.partial, true);
  assert.equal(statSync(file).mode & 0o777, 0o600);
});

import { writeFileSync } from "node:fs";
import { readArchive, removeThread } from "./history-removals.mjs";

test("removing one thread hides it immediately and purges it on every sync", t => {
  const dir = mkdtempSync(tmpdir() + "/removal-");
  t.after(() => rmSync(dir, { recursive: true }));
  const file = dir + "/threads.sqlite";
  const now = new Date().toISOString();
  const threads = ["one", "two"].map(id => ({
    id, title: "Same title", projectId: "p", projectName: "Project",
    projectPresent: 1, projectDeletedAt: null, createdAt: now, deletedAt: null,
  }));
  const turns = threads.map(({ id }) => ({
    thread: id, turnId: id, localDay: now.slice(0,10), time: now,
    provider: "codex", model: "model", input: 100, output: 10, cache: 80, partial: false,
  }));
  const sync = () => syncHistory(file, threads, turns, [], now);
  writeFileSync(dir + "/threads.json", JSON.stringify({ records: sync() }));
  assert.equal(removeThread(dir, "missing"), false);
  assert.equal(removeThread(dir, "one"), true);
  assert.deepEqual(readArchive(dir).records.map(r => r.id), ["two"]);
  assert.equal(sync().length, 1);
  assert.equal(sync()[0].id, "two");
  const db = new DatabaseSync(file, { readOnly: true });
  for (const table of ["names", "usage"])
    assert.deepEqual(db.prepare("SELECT thread FROM " + table).all().map(r => r.thread), ["two"]);
  db.close();
});

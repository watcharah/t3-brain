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
create table orchestration_v2_projection_provider_turns(run_attempt_id,provider_thread_id,completed_at,payload_json);
create table orchestration_v2_projection_run_attempts(attempt_id,provider_instance_id,provider,run_id);
create table orchestration_v2_projection_runs(run_id,provider_instance_id,payload_json);
insert into orchestration_v2_projection_run_attempts values(1,'cursor','cursor',1),(2,'custom','claudeAgent',2);
insert into orchestration_v2_projection_runs values(1,'cursor','{"modelSelection":{"model":"grok"}}');
`);
  const insert = db.prepare(
    "insert into orchestration_v2_projection_provider_turns values(?,'same',?,?)",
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
    insert.run(1, time, data);
  insert.run(2, "2026-12-26T03:00:00.000Z", data);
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
});

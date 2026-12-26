import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

import { init, mutate, pages, search, lint } from "./wiki.mjs";
function setup(t) {
  const dir = mkdtempSync(tmpdir() + "/brain-wiki-");
  process.env.BRAIN_VAULT = dir;
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  init();
  return dir;
}
test("review, update, link and delete", (t) => {
  setup(t);
  const source = mutate({
    category: "06-Sources",
    project: "beta",
    body: "ต้นฉบับ",
    title: "Ref",
  });
  assert.throws(() => mutate({ ...source, action: "delete" }));
  const draft = mutate({
    action: "propose",
    title: "Test",
    body: "[[Ref]] ทดสอบ",
    project: "brain",
  });
  assert.equal(search("ทดสอบ").length, 0);
  const note = mutate({ ...draft, action: "approve" });
  assert.equal(search("ทด", "brain")[0].id, note.id);
  assert.deepEqual(lint(), []);
  assert.equal(search("", "other").length, 0);
  const revision = mutate({
    action: "propose",
    title: "Test",
    project: "brain",
    target: note.id,
    base: note.version,
    body: "new",
  });
  const updated = mutate({ ...revision, action: "approve" });
  assert.equal(updated.body, "new");
  mutate({ ...updated, action: "delete" });
  assert.equal(pages().length, 1);
});
test("external changes survive stale approval", (t) => {
  const dir = setup(t);
  const page = mutate({ title: "A", project: "p", body: "original" });
  const draft = mutate({
    action: "propose",
    title: "A",
    target: page.id,
    base: page.version,
    project: "p",
    body: "draft",
  });
  writeFileSync(dir + "/" + page.id, "newer");
  assert.throws(() => mutate({ ...draft, action: "approve" }), /Conflict/);
  assert.equal(search()[0].body, "newer");
  assert.throws(() => mutate({ title: "../escape", body: "a", project: "b" }));
});
import { keyword } from "./keyword.mjs";
import { syncVault, timeline } from "./wiki.mjs";
test("Obsidian edits are indexed and recorded", (t) => {
  const dir = setup(t);
  const name = dir + "/03-Knowledge/การค้นหา.md";
  writeFileSync(name, "ความจำ");
  syncVault();
  assert.equal(keyword("ความจำ").length, 1);
  writeFileSync(name, "updated");
  syncVault();
  assert.equal(keyword("ความจำ").length, 0);
  assert.equal(keyword("updated").length, 1);
  assert.match(timeline()[0], /Obsidian/);
});

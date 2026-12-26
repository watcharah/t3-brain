import { DatabaseSync } from "node:sqlite";
import { search } from "./wiki.mjs";
let index, fingerprint;
export function keyword(query = "", project = "") {
  if ([...query].length < 3) return search(query, project);
  const notes = search("", project);
  const key = JSON.stringify(notes.map((n) => [n.id, n.version]));
  if (key !== fingerprint) {
    index?.close();
    index = new DatabaseSync(":memory:");
    index.exec(
      "CREATE VIRTUAL TABLE wiki USING fts5(content,tokenize='trigram')",
    );
    const insert = index.prepare(
      "INSERT INTO wiki(rowid,content) VALUES (?,?)",
    );
    notes.forEach((n, i) =>
      insert.run(i + 1, [n.title, n.project, n.body].join(" ")),
    );
    fingerprint = key;
  }
  return index
    .prepare("SELECT rowid FROM wiki WHERE wiki MATCH ? ORDER BY rank")
    .all('"' + query.replaceAll('"', '""') + '"')
    .map((r) => notes[r.rowid - 1]);
}

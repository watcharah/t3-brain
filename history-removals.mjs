import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const digest = id => createHash("sha256").update(id).digest("hex");

// The container never writes the macOS watcher's SQLite database. A permanent
// marker excludes the ID immediately and requests cleanup on each sync.
export function removals(dir) {
  const folder = join(dir, "excluded-threads");
  let hashes;
  try {
    hashes = new Set(readdirSync(folder));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    hashes = new Set();
  }
  return id => hashes.size > 0 && hashes.has(digest(id));
}

export function readArchive(dir) {
  const data = JSON.parse(readFileSync(join(dir, "threads.json"), "utf8"));
  const excluded = removals(dir);
  data.records = data.records.filter(row => !excluded(row.id));
  return data;
}

export function removeThread(dir, id) {
  if (typeof id !== "string" || !id.trim()) return false;
  if (!readArchive(dir).records.some(row => row.id === id)) return false;
  const folder = join(dir, "excluded-threads");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  writeFileSync(join(folder, digest(id)), "", { mode: 0o600 });
  return true;
}

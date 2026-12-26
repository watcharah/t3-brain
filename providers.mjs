import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
const dir = homedir() + "/.t3-brain";
const settings = JSON.parse(
  readFileSync(homedir() + "/.t3/userdata/settings.json", "utf8"),
);
const names = {
  codex: "Codex",
  cursor: "Grok Build",
  claudeAgent: "Claude",
  opencode: "OpenCode",
  antigravity: "Antigravity",
  kiro: "Kiro",
  muse: "Muse Code",
  pi: "Pi",
};
const instances = {
  codex: { driver: "codex", enabled: true },
  ...settings.providerInstances,
};
const providers = Object.entries(instances)
  .filter(([id, p]) => p.enabled ?? id === "codex")
  .map(([id, p]) => ({
    id,
    name: p.displayName || names[id] || id,
    driver: names[p.driver] || p.driver || id,
  }));
mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = dir + "/providers.json";
writeFileSync(file + ".tmp", JSON.stringify(providers), { mode: 0o600 });
renameSync(file + ".tmp", file);

import { readTurns } from "./turns.mjs";
import { syncHistory } from "./thread-history.mjs";
const snapshot = readTurns(homedir() + "/.t3/userdata/statev2.sqlite", new Date(),
  (threads, turns, updated) => {
    try {
      const records = syncHistory(dir + "/threads.sqlite", threads, turns, providers, updated);
      const path = dir + "/threads.json";
      writeFileSync(path + ".tmp", JSON.stringify({ updated, records }), { mode: 0o600 });
      renameSync(path + ".tmp", path);
      return records;
    } catch (error) {
      console.error("Thread history sync failed", error.message);
      return [];
    }
  });
const usageFile = dir + "/turns.json";
writeFileSync(usageFile + ".tmp", JSON.stringify(snapshot), { mode: 0o600 });
renameSync(usageFile + ".tmp", usageFile);

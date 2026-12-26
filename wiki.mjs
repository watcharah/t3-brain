import fs from "node:fs";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import YAML from "yaml";
export const folders = [
  "00-Inbox",
  "01-Profile",
  "02-Projects",
  "03-Knowledge",
  "04-Sessions",
  "05-Decisions",
  "06-Sources",
];
const root = () => process.env.BRAIN_VAULT || "/vault";
const digest = (s) => createHash("sha256").update(s).digest("hex");
const now = () => new Date().toISOString();
function file(id) {
  const parts = id.split("/");
  if (parts.some((x) => !x || x.startsWith(".") || x.includes("\\")))
    throw Error("Invalid path");
  let p = root();
  for (const part of parts) {
    p = path.join(p, part);
    if (fs.existsSync(p) && fs.lstatSync(p).isSymbolicLink())
      throw Error("Symlink");
  }
  return p;
}
function put(id, text) {
  const dest = file(id),
    tmp = fileTemp(dest);
  try {
    fs.writeFileSync(tmp, text, { flag: "wx" });
    fs.renameSync(tmp, dest);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
function fileTemp(dest) {
  return path.join(path.dirname(dest), "." + randomUUID());
}
function read(id) {
  const text = fs.readFileSync(file(id), "utf8");
  const header = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  let meta = {};
  try {
    if (header) meta = YAML.parse(header[1]) || {};
  } catch {
    console.warn("Invalid YAML", id);
  }
  const body = text.slice(header?.[0].length || 0).trim();
  const folder = id.split("/")[0],
    title = path.basename(id, ".md");
  return {
    id,
    folder,
    title,
    body,
    project: String(meta.project || "Global"),
    created: String(meta.created || ""),
    updated: String(meta.updated || fs.statSync(file(id)).mtime.toISOString()),
    version: digest(text),
    links: [...body.matchAll(/\[\[([^\]|#]+)(?:[^\]]*)\]\]/g)].map((m) => m[1]),
    target: typeof meta.target === "string" ? meta.target : null,
    base: meta.base,
    category: typeof meta.category === "string" ? meta.category : null,
    proposedTitle:
      typeof meta.proposedTitle === "string" ? meta.proposedTitle : null,
  };
}
export function pages() {
  const result = [];
  function walk(dir) {
    for (const e of fs.readdirSync(dir ? file(dir) : root(), {
      withFileTypes: true,
    })) {
      if (e.name.startsWith(".")) continue;
      const id = dir ? dir + "/" + e.name : e.name;
      if (e.isDirectory()) walk(id);
      if (
        e.isFile() &&
        e.name.endsWith(".md") &&
        !["index.md", "log.md", "AGENTS.md"].includes(id)
      )
        result.push(read(id));
    }
  }
  walk("");
  return result.sort((a, b) => b.updated.localeCompare(a.updated));
}
export function search(query = "", project = "") {
  return pages().filter(
    (n) =>
      n.folder !== folders[0] &&
      (!project || n.project === project) &&
      [n.title, n.project, n.body]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
}
function git(...args) {
  return execFileSync(
    "git",
    [
      "-c",
      "safe.directory=" + root(),
      "--literal-pathspecs",
      "-c",
      "core.hooksPath=/dev/null",
      "-c",
      "user.name=T3 Brain",
      "-c",
      "user.email=brain@localhost",
      "-C",
      root(),
      ...args,
    ],
    { encoding: "utf8" },
  );
}
function record(action, ids) {
  const index = ["# T3 Brain", "", "[[log|Timeline]]", ""];
  for (const n of search())
    index.push(
      "- [[" + n.id.slice(0, -3) + "|" + n.title + "]] · " + n.project,
    );
  put("index.md", index.join("\n") + "\n");
  const log = file("log.md");
  put(
    "log.md",
    (fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "# Timeline\n") +
      "\n- " +
      now() +
      " · " +
      action +
      " · " +
      ids.join(" → ") +
      "\n",
  );
  const files = [...ids, "index.md", "log.md"];
  git("add", "--", ...files);
  git("commit", "-qm", action, "--", ...files);
}
export function timeline() {
  return fs
    .readFileSync(file("log.md"), "utf8")
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .reverse();
}
function encode(meta, body) {
  return "---\n" + YAML.stringify(meta) + "---\n\n" + body.trim() + "\n";
}
function validate(s, max) {
  if (typeof s !== "string" || !s.trim() || s.length > max)
    throw Error("Invalid value");
  return s.trim();
}
function titleOf(s) {
  const title = validate(s, 120);
  if (
    /[\\/:*?"<>|#^[\]\x00-\x1f]/.test(title) ||
    title.startsWith(".") ||
    Buffer.byteLength(title) > 235
  )
    throw Error("Invalid title");
  return title;
}
function lock(run) {
  const dir = path.join(root(), ".brain-lock");
  fs.mkdirSync(dir);
  try {
    return run();
  } finally {
    fs.rmdirSync(dir);
  }
}
export function mutate({
  action = "save",
  id,
  version,
  project,
  body,
  title,
  category = "03-Knowledge",
  target,
  base,
}) {
  return lock(() => {
    snapshot();
    const all = pages(),
      old = id && all.find((n) => n.id === id);
    if (id && (!old || old.version !== version)) throw Error("Conflict");
    if (old && !folders.includes(old.folder)) throw Error("Unmanaged page");
    if (old?.folder === "06-Sources") throw Error("Immutable source");
    if (action === "delete" && old) {
      fs.unlinkSync(file(id));
      record("Delete", [id]);
      return { id };
    }
    let draft;
    if (action === "approve") {
      if (old?.folder !== "00-Inbox") throw Error("Invalid draft");
      draft = old;
      ({ project, body, category, base, target } = draft);
      title = draft.proposedTitle;
      id = target;
    } else if (!["save", "propose"].includes(action))
      throw Error("Unknown action");
    const existing = id && all.find((n) => n.id === id);
    if (draft && id && (!existing || existing.version !== base))
      throw Error("Conflict");
    if (
      existing &&
      (!folders.includes(existing.folder) ||
        (draft && existing.folder === folders[0]))
    )
      throw Error("Invalid target");
    if (existing?.folder === "06-Sources") throw Error("Immutable source");
    project = validate(project, 120);
    body = validate(body, 64000);
    const stamp = now();
    let meta = { project, created: stamp, updated: stamp };
    if (action === "propose") {
      if (id) throw Error("Use target");
      const page = target && all.find((n) => n.id === target);
      if (
        target &&
        (!page ||
          page.version !== base ||
          ["06-Sources", "00-Inbox"].includes(page.folder))
      )
        throw Error("Conflict");
      meta = {
        ...meta,
        category,
        target: target || null,
        base: base || null,
        proposedTitle: titleOf(title),
      };
      if (!folders.slice(1, 6).includes(category))
        throw Error("Invalid category");
      category = "00-Inbox";
      title = "Review " + randomUUID().slice(0, 8);
    }
    if (existing) {
      const raw = fs.readFileSync(file(id), "utf8");
      const header = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
      meta = {
        ...(header ? YAML.parse(header[1]) : {}),
        project,
        updated: stamp,
      };
    } else {
      if (!folders.slice(action === "propose" ? 0 : 1).includes(category))
        throw Error("Invalid category");
      id =
        category +
        "/" +
        titleOf(title || "Note " + randomUUID().slice(0, 8)) +
        ".md";
      if (fs.existsSync(file(id))) throw Error("Duplicate title");
    }
    put(id, encode(meta, body));
    if (draft) fs.unlinkSync(file(draft.id));
    record(
      draft
        ? "Approve"
        : action === "propose"
          ? "Propose"
          : existing
            ? "Update"
            : "Create",
      draft ? [draft.id, id] : [id],
    );
    return read(id);
  });
}
export function init() {
  for (const dir of folders) fs.mkdirSync(file(dir), { recursive: true });
  if (!fs.existsSync(path.join(root(), ".git"))) git("init", "-q");
  if (!fs.existsSync(file("AGENTS.md"))) {
    put(
      "AGENTS.md",
      fs.readFileSync(new URL("./wiki-guide.md", import.meta.url), "utf8"),
    );
    record("Initialize", ["AGENTS.md"]);
  }
}
export async function recall(query = "", project = "", semantic = false) {
  if (!query || !semantic) return search(query, project);
  const notes = search("", project);
  const res = await fetch("http://127.0.0.1:3311", {
    method: "POST",
    body: JSON.stringify({
      query,
      texts: notes.map((n) => n.title + " " + n.body),
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw Error("Embedding unavailable");
  const scores = await res.json();
  return notes
    .map((n, i) => ({ ...n, score: scores[i] }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);
}
export function lint() {
  const all = search();
  const keys = new Set(all.flatMap((n) => [n.title, n.id.slice(0, -3)]));
  return all
    .map((n) => ({
      id: n.id,
      missing: n.links.filter((l) => !keys.has(l)),
      isolated:
        !n.links.length &&
        !all.some(
          (x) =>
            x.links.includes(n.title) || x.links.includes(n.id.slice(0, -3)),
        ),
    }))
    .filter((x) => x.isolated || x.missing.length);
}

// Limit automatic history to Markdown notes inside the managed folders.
function snapshot() {
  const changes = git(
    "status",
    "--porcelain=v1",
    "--no-renames",
    "-z",
    "-uall",
    "--",
    ...folders,
  );
  const ids = changes
    .split("\0")
    .filter(
      (line) =>
        line.startsWith("?? ") ||
        line.startsWith(" M ") ||
        line.startsWith(" D "),
    )
    .map((line) => line.slice(3))
    .filter(
      (id) =>
        id.endsWith(".md") &&
        !id.split("/").some((p) => p.startsWith(".")) &&
        !fs.lstatSync(file(id), { throwIfNoEntry: false })?.isSymbolicLink(),
    );
  if (ids.length) record("Obsidian", ids);
}
export function syncVault() {
  lock(snapshot);
}

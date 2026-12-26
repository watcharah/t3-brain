# T3 Brain

Local Next.js dashboard and stdio MCP server for T3 Code on macOS. Requires Node 22.13+ on the host, a running Podman machine, Compose and the local T3 statev2.sqlite database.

```sh
mkdir -p "$HOME/Documents/T3-Brain"
sh sync-macos.sh
sh download-model.sh
podman compose up -d --build
```

Open http://127.0.0.1:3300. Run `podman compose down` to stop. Rebuild after source changes. Run `npm test` to test the collector and wiki.

## Providers

Run `sh sync-macos.sh` to install or refresh the per-user launchd watcher. It exports only enabled provider IDs, names and driver labels from T3 settings to ~/.t3-brain/providers.json. Codex defaults to enabled. Enabled does not verify authentication. Rerun after changing Node paths. To disable automatic updates use `launchctl bootout gui/$(id -u)/local.t3-brain.providers` and remove ~/Library/LaunchAgents/local.t3-brain.providers.plist.

Dashboard refreshes every 10 seconds while visible. The macOS watcher opens ~/.t3/userdata/statev2.sqlite read-only every 10 seconds and exports per-session aggregates to ~/.t3-brain/turns.json. All provider instances with turnTokenUsage are included, by completion time in Bangkok. Input includes cached input. Totals count main-agent input and output only, excluding separate otherUsage and context size. Missing usage is not estimated. The snapshot becomes stale after 60 seconds. The database schema is internal to T3 Code and may change. The six first providers appear in the overview, all in Connections.

## Thread history

Run `sh sync-macos.sh` after updating the collector. The macOS watcher reads T3 Code in read-only mode every 10 seconds. Open เซสชัน → ประวัติเธรด to filter by project and expand a thread for its observed titles and daily usage by provider and model, in Bangkok time.

The watcher creates `~/.t3-brain/threads.sqlite` and publishes `~/.t3-brain/threads.json` for the local dashboard. Back up the SQLite database separately from the vault. These files retain thread and project names, IDs, timestamps and usage after deletion in T3 Code. There is no automatic expiry. Titles may contain sensitive information. No message bodies are collected, and the history is excluded from the tokens_today MCP tool.

To remove one thread from the archive, click its trash icon and confirm. The dashboard immediately excludes that ID. The next successful watcher sync removes its titles and usage from the archive database and refreshes the export. Permanent hashed ID markers in `~/.t3-brain/excluded-threads/` prevent reimport, including future turns for that thread. Keep these markers with any backups. This leaves T3 Code, today's live sessions and overall token totals intact.

The first sync imports available metadata and measured turns. A title already erased before a sync cannot be recovered here. Rename timestamps indicate when the watcher observed the change. Changes between polls or while the watcher is stopped can be missed. Deletion badges depend on T3 supplying a deletion timestamp. Missing token counts are not estimated.

## Obsidian and LLM Wiki

Open ~/Documents/T3-Brain as a vault in Obsidian. This dedicated vault is shared with local T3 agents. Project filters are not access controls. Do not add secrets. Keep the original SQLite database as a backup. This installation had no previous notes. No SQLite import runs automatically.

- The dashboard reads Markdown every 10 seconds. New notes use YAML metadata and Obsidian links. Use a unique title within each category. Open Knowledge for editing, Brain Graph to follow links, Timeline for activity, Projects for filtering and Review for drafts.
- 00-Inbox is for proposals. 01-Profile through 05-Decisions are editable. 06-Sources is read-only after creation through T3 Brain. Put source documents there as Markdown. The container maintains index.md and log.md. AGENTS.md describes the wiki workflow.
- Git tracks changes made by the dashboard and MCP. A local watcher snapshots externally changed Markdown in the numbered folders every 15 seconds while running. Commits stay local and retain previous versions even after deletion. Keep independent backups. Avoid staging files manually in the vault. Use git log from the vault for history.
- T3 MCP command is podman exec -i t3-brain node mcp.mjs. Use remember for explicitly approved facts, recall for search, wiki_propose for drafts, wiki_lint for missing links, and tokens_today for usage. For revisions pass the target id and its base version from recall. Accepting a draft checks for concurrent changes. Rejecting a draft deletes its working file.
- Agents do the synthesis when asked. There is no automatic transcript capture or background LLM. Example prompt — “ใช้ recall อ่านแหล่งข้อมูลของโปรเจกต์ t3-brain แล้วใช้ wiki_propose เสนอหน้าสรุปพร้อมลิงก์ไปยังต้นฉบับ”
- MCP keyword search uses an in-memory SQLite FTS5 trigram index and direct matching for short queries. Set semantic=true on recall or use the dashboard semantic button to rank pages with local Xenova/paraphrase-multilingual-MiniLM-L12-v2. The model files are downloaded once by download-model.sh. Embeddings are cached in RAM. No note text is sent to the model download host. Agents can send recalled text to their own configured model providers.

# t3-brain

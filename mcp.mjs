import { keyword } from "./keyword.mjs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { mutate, recall, lint } from "./wiki.mjs";
import { usage } from "./core.mjs";
const server = new McpServer({ name: "t3-brain", version: "1.0.0" });
function tool(name, description, inputSchema, run) {
  server.registerTool(name, { description, inputSchema }, async (args) => ({
    content: [{ type: "text", text: JSON.stringify(await run(args)) }],
  }));
}
tool(
  "remember",
  "Save a user-approved note for a project. Never save credentials.",
  { project: z.string(), body: z.string(), title: z.string().optional() },
  (a) => mutate(a),
);
tool(
  "recall",
  "Find saved notes by keyword and optional exact project.",
  {
    query: z.string().default(""),
    project: z.string().optional(),
    semantic: z.boolean().default(false),
  },
  async (a) =>
    (a.semantic
      ? await recall(a.query, a.project, true)
      : keyword(a.query, a.project)
    ).slice(0, 30),
);
tool(
  "tokens_today",
  "All T3 providers, completed main-agent turns grouped by session for today in Bangkok. Cache is included in input.",
  {},
  () => usage(),
);
tool(
  "wiki_propose",
  "Synthesize sources into a complete Markdown draft for human review. Cite sources via [[folder/page]]. For revisions provide target id and base version from recall. Never include secrets.",
  {
    title: z.string(),
    project: z.string(),
    body: z.string(),
    category: z
      .enum([
        "01-Profile",
        "02-Projects",
        "03-Knowledge",
        "04-Sessions",
        "05-Decisions",
      ])
      .default("03-Knowledge"),
    target: z.string().optional(),
    base: z.string().optional(),
  },
  (a) => mutate({ ...a, action: "propose" }),
);
tool(
  "wiki_lint",
  "Check approved wiki pages for missing links and isolated pages.",
  {},
  () => lint(),
);
await server.connect(new StdioServerTransport());

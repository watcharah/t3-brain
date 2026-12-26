import { readArchive, removeThread } from "../../history-removals.mjs";
import { mutate, pages, timeline, recall } from "../../wiki.mjs";
import { providers, snapshot } from "../../core.mjs";
function allowed(req) {
  const host = req.headers.get("host");
  const origin = req.headers.get("origin");
  return (
    ["localhost:3300", "127.0.0.1:3300"].includes(host) &&
    (!origin || origin === "http://" + host)
  );
}
export function GET(req) {
  if (!allowed(req)) return new Response(null, { status: 403 });
  if (new URL(req.url).searchParams.has("threads")) {
    try {
      return Response.json(readArchive("/data"), {
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  const data = snapshot();
  return Response.json(
    {
      providers: providers(data.rows),
      ...data,
      notes: pages(),
      history: timeline(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req) {
  if (!allowed(req) || req.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 403 });
  try {
    const data = await req.json();
    if (data.action === "semantic")
      return Response.json(await recall(data.query, "", true));
    return Response.json(mutate(data));
  } catch (e) {
    console.error(e.message);
    if (e.message === "Conflict") return new Response(null, { status: 409 });
    return new Response(null, { status: 400 });
  }
}

export async function DELETE(req) {
  if (!allowed(req) || req.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 403 });
  const body = await req.json().catch(() => null);
  if (body?.action !== "deleteThreadHistory" || typeof body.id !== "string")
    return new Response(null, { status: 400 });
  try {
    return new Response(null, { status: removeThread("/data", body.id) ? 204 : 404 });
  } catch {
    return new Response(null, { status: 503 });
  }
}

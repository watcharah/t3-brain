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

import { pipeline, env } from "@huggingface/transformers";
import { createServer } from "node:http";
env.allowRemoteModels = false;
env.localModelPath = "/data/models/";
const embed = await pipeline("feature-extraction", "multilingual", {
  dtype: "q8",
  session_options: { intraOpNumThreads: 2 },
});
const cache = new Map();
async function vector(s) {
  if (!cache.has(s)) {
    if (cache.size >= 512) cache.delete(cache.keys().next().value);
    cache.set(s, (await embed(s, { pooling: "mean", normalize: true })).data);
  }
  return cache.get(s);
}
createServer(async (req, res) => {
  try {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const { query, texts } = JSON.parse(raw),
      q = await vector(query),
      scores = [];
    for (const s of texts) {
      let score = -1;
      for (let i = 0; i < s.length; i += 400) {
        const v = await vector(s.slice(i, i + 450));
        score = Math.max(
          score,
          v.reduce((sum, n, i) => sum + n * q[i], 0),
        );
      }
      scores.push(score);
    }
    res.end(JSON.stringify(scores));
  } catch (e) {
    console.error(e.message);
    res.writeHead(500).end();
  }
}).listen(3311, "127.0.0.1");

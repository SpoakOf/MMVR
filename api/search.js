const { json, cors, cleanText, providerStatus, nexusSearch, modioSearch, nexusConfigured, modioConfig } = require("../lib/providers");

module.exports = async function handler(req, res) {
  cors(req, res);
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
  const game = String(req.query.game || "bas").toLowerCase();
  if (!["bas", "bonelab"].includes(game)) return json(res, 400, { error: "Unsupported game workspace." });
  const query = cleanText(req.query.q || "", 100);
  const source = ["all", "nexus", "modio"].includes(req.query.source) ? req.query.source : "all";
  const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit || "80", 10) || 80));
  const credentials = {
    nexusKey: req.headers["x-nexus-api-key"] || "",
    key: req.headers["x-modio-api-key"] || "",
    gameId: req.headers[game === "bas" ? "x-modio-bas-game-id" : "x-modio-bonelab-game-id"] || ""
  };
  const tasks = [];
  if ((source === "all" || source === "nexus") && nexusConfigured(credentials.nexusKey)) tasks.push(["nexus", nexusSearch(game, query, limit, credentials.nexusKey)]);
  if ((source === "all" || source === "modio") && modioConfig(game, credentials)) tasks.push(["modio", modioSearch(game, query, limit, credentials)]);
  if (!tasks.length) return json(res, 200, { game, query, results: [], providers: providerStatus(game, credentials), notice: "No provider credentials are configured for this workspace yet." });
  const settled = await Promise.allSettled(tasks.map(x => x[1]));
  const results = [];
  const errors = {};
  settled.forEach((result, index) => {
    const provider = tasks[index][0];
    if (result.status === "fulfilled") results.push(...result.value);
    else errors[provider] = result.reason?.message || "Provider request failed.";
  });
  const unique = [...new Map(results.map(mod => [mod.id, mod])).values()];
  unique.sort((a, b) => (b.relevance || 0) - (a.relevance || 0) || b.downloads - a.downloads);
  return json(res, 200, { game, query, results: unique.slice(0, limit), providers: providerStatus(game, credentials), errors, notice: Object.keys(errors).length ? "One or more providers could not be reached." : null });
};

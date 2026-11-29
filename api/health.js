const { json, cors, providerStatus } = require("../lib/providers");
module.exports = function handler(req, res) {
  cors(req, res);
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
  const game = ["bas", "bonelab"].includes(String(req.query.game || "").toLowerCase()) ? String(req.query.game).toLowerCase() : "bas";
  const credentials = {
    nexusKey: req.headers["x-nexus-api-key"] || "",
    key: req.headers["x-modio-api-key"] || "",
    gameId: req.headers[game === "bas" ? "x-modio-bas-game-id" : "x-modio-bonelab-game-id"] || ""
  };
  return json(res, 200, { app: "MMVR", apiVersion: "0.2.0", game, providers: providerStatus(game, credentials) });
};

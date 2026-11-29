const { json, providerStatus } = require("./_lib/providers");
module.exports = function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
  const game = ["bas", "bonelab"].includes(String(req.query.game || "").toLowerCase()) ? String(req.query.game).toLowerCase() : "bas";
  return json(res, 200, { app: "MMVR", apiVersion: "0.2.0", game, providers: providerStatus(game) });
};

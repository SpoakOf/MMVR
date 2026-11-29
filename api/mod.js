const { json, cors, cleanText, GAME_CONFIG, modioConfig, requestJson, requestNexusGraphQL, normalizeNexus, normalizeModio, secureUrl } = require("../lib/providers");

module.exports = async function handler(req, res) {
  cors(req, res);
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
  const game = String(req.query.game || "bas").toLowerCase();
  const source = String(req.query.source || "");
  const id = String(req.query.id || "");
  if (!GAME_CONFIG[game] || !["nexus", "modio"].includes(source) || !/^\d+$/.test(id)) {
    return json(res, 400, { error: "A valid game, source, and numeric provider ID are required." });
  }
  try {
    if (source === "nexus") {
      const nexusKey = req.headers["x-nexus-api-key"] || "";
      if (!nexusKey && !process.env.NEXUS_API_KEY) return json(res, 503, { error: "Nexus Mods API key is not configured. Add your key in Settings." });
      const domain = GAME_CONFIG[game].nexusDomain;
      const modQuery = `query MMVRModDetails($filter: ModsFilter, $count: Int) {
        mods(filter: $filter, count: $count) {
          nodes { id modId gameId name author category summary description pictureUrl downloads updatedAt version directDownloadEnabled }
        }
      }`;
      const filter = {
        op: "AND",
        gameDomainName: [{ value: domain, op: "EQUALS" }],
        modId: [{ value: id, op: "EQUALS" }]
      };
      const data = await requestNexusGraphQL(modQuery, { filter, count: 1 }, nexusKey);
      const rawMod = data.mods?.nodes?.[0];
      if (!rawMod) return json(res, 404, { error: "Nexus mod was not found for this game." });
      const filesQuery = `query MMVRModFiles($gameId: ID!, $modId: ID!) {
        modFiles(gameId: $gameId, modId: $modId) {
          fileId name version size sizeInBytes date category primary uri totalDownloads
        }
      }`;
      const fileData = await requestNexusGraphQL(filesQuery, {
        gameId: String(rawMod.gameId), modId: String(rawMod.modId)
      }, nexusKey);
      const files = (fileData.modFiles || []).map(file => ({
        id: file.fileId,
        name: cleanText(file.name, 160),
        version: cleanText(file.version, 50),
        size: Number(file.sizeInBytes || Number(file.size || 0) * 1024),
        date: file.date || null,
        category: cleanText(file.category, 40),
        primary: Boolean(file.primary),
        download: rawMod.directDownloadEnabled && secureUrl(file.uri)
          ? { status: "direct", url: secureUrl(file.uri), expiresAt: null }
          : { status: "provider_page", url: null }
      }));
      return json(res, 200, {
        mod: normalizeNexus(rawMod, game),
        details: { description: cleanText(rawMod.description || rawMod.summary, 6000), version: cleanText(rawMod.version, 50), updated: rawMod.updatedAt || null },
        files
      });
    }
    const credentials = { key: req.headers["x-modio-api-key"] || "", gameId: req.headers[game === "bas" ? "x-modio-bas-game-id" : "x-modio-bonelab-game-id"] || "" };
    const cfg = modioConfig(game, credentials);
    if (!cfg) return json(res, 503, { error: "mod.io API is not configured for this game." });
    const base = cfg.base + "/games/" + encodeURIComponent(cfg.gameId) + "/mods/" + encodeURIComponent(id);
    const auth = { Accept: "application/json", "X-Modio-Platform": "windows" };
    const [mod, fileData] = await Promise.all([
      requestJson(base + "?api_key=" + encodeURIComponent(cfg.key), auth),
      requestJson(base + "/files?api_key=" + encodeURIComponent(cfg.key) + "&_limit=20&_sort=-date_added", auth).catch(() => ({ data: [] }))
    ]);
    const normalized = normalizeModio(mod, game);
    const files = (fileData.data || []).map(file => ({
      id: file.id, name: cleanText(file.filename || file.name, 160),
      version: cleanText(file.version, 50), size: Number(file.filesize || 0),
      date: file.date_added || null,
      download: secureUrl(file.download?.binary_url) ? {
        status: "direct", url: secureUrl(file.download.binary_url), expiresAt: file.download.date_expires || null
      } : { status: "provider_page", url: null }
    }));
    return json(res, 200, { mod: normalized, details: { description: cleanText(mod.description, 6000), version: normalized.version }, files });
  } catch (error) {
    return json(res, error.status && error.status >= 400 && error.status < 500 ? error.status : 502, { error: error.message || "Provider request failed." });
  }
};

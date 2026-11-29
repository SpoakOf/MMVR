const { json, cleanText, GAME_CONFIG, nexusHeaders, modioConfig, requestJson, normalizeNexus, normalizeModio } = require("../lib/providers");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed." });
  const game = String(req.query.game || "bas").toLowerCase();
  const source = String(req.query.source || "");
  const id = String(req.query.id || "");
  if (!GAME_CONFIG[game] || !["nexus", "modio"].includes(source) || !/^\d+$/.test(id)) {
    return json(res, 400, { error: "A valid game, source, and numeric provider ID are required." });
  }
  try {
    if (source === "nexus") {
      const key = req.headers["x-nexus-api-key"] || process.env.NEXUS_APPLICATION_API_KEY;
      if (!key) return json(res, 503, { error: "Nexus API key is not configured in this browser session." });
      const base = "https://api.nexusmods.com/v1/games/" + GAME_CONFIG[game].nexusDomain + "/mods/" + id;
      const headers = nexusHeaders(key);
      const [mod, files] = await Promise.all([
        requestJson(base + ".json", headers),
        requestJson(base + "/files.json", headers).catch(() => [])
      ]);
      return json(res, 200, {
        mod: normalizeNexus(mod, game),
        details: { description: cleanText(mod.description, 6000), version: cleanText(mod.version, 50), updated: mod.updated_timestamp || null },
        files: (Array.isArray(files) ? files : files.files || []).map(file => ({
          id: file.file_id, name: cleanText(file.name, 160), version: cleanText(file.version, 50),
          size: Number(file.size_kb || 0) * 1024, category: cleanText(file.category_name, 60),
          primary: Boolean(file.is_primary), download: { status: "provider_page", url: null }
        }))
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
      download: file.download?.binary_url ? {
        status: "direct", url: file.download.binary_url, expiresAt: file.download.date_expires || null
      } : { status: "provider_page", url: null }
    }));
    return json(res, 200, { mod: normalized, details: { description: cleanText(mod.description, 6000), version: normalized.version }, files });
  } catch (error) {
    return json(res, error.status && error.status >= 400 && error.status < 500 ? error.status : 502, { error: error.message || "Provider request failed." });
  }
};

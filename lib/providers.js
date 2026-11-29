const GAME_CONFIG = {
  bas: { nexusDomain: "bladeandsorcery", modioId: process.env.MODIO_BAS_GAME_ID },
  bonelab: { nexusDomain: "bonelab", modioId: process.env.MODIO_BONELAB_GAME_ID || "3809" }
};

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=240");
  res.end(JSON.stringify(body));
}
function cleanText(value, max = 500) {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
function inferCategory(name, description, tags = []) {
  const text = [name, description, ...tags].join(" ").toLowerCase();
  if (/avatar|character|npc|player model|skin/.test(text)) return "Characters";
  if (/weapon|sword|gun|firearm|pistol|rifle|blade/.test(text)) return "Weapons";
  if (/map|level|arena|environment|sandbox/.test(text)) return "Maps";
  if (/framework|sdk|library|api|dependency|loader/.test(text)) return "Frameworks";
  if (/texture|visual|graphic|lighting|shader|effect|reshade/.test(text)) return "Visuals";
  if (/gameplay|physics|movement|combat|mechanic|difficulty/.test(text)) return "Gameplay";
  return "Other";
}
function nexusHeaders(apiKey) {
  return {
    apikey: apiKey || process.env.NEXUS_APPLICATION_API_KEY || "",
    "Application-Name": process.env.NEXUS_APPLICATION_NAME || "MMVR",
    "Application-Version": process.env.NEXUS_APPLICATION_VERSION || "0.2.0",
    Accept: "application/json"
  };
}
function modioConfig(game, credentials = {}) {
  const cfg = GAME_CONFIG[game];
  if (!cfg) return null;
  const gameId = credentials.gameId || cfg.modioId;
  const key = credentials.key || process.env.MODIO_API_KEY;
  if (!gameId || !key) return null;
  const base = process.env[game === "bas" ? "MODIO_BAS_API_BASE_URL" : "MODIO_BONELAB_API_BASE_URL"]
    || "https://g-" + encodeURIComponent(gameId) + ".modapi.io/v1";
  return { gameId, key, base: base.replace(/\/$/, "") };
}
function nexusConfigured(apiKey) { return Boolean(apiKey || process.env.NEXUS_APPLICATION_API_KEY); }
function providerStatus(game, credentials = {}) {
  return {
    nexus: { configured: nexusConfigured(credentials.nexusKey), gameSupported: Boolean(GAME_CONFIG[game]) },
    modio: { configured: Boolean(modioConfig(game, credentials)), gameSupported: Boolean(GAME_CONFIG[game]) }
  };
}
async function requestJson(url, headers = {}) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error("Provider returned an unreadable response."); }
  if (!response.ok) {
    const message = data?.error?.message || data?.message || "Provider request failed (" + response.status + ").";
    const error = new Error(cleanText(message, 180));
    error.status = response.status;
    throw error;
  }
  return data;
}
function normalizeNexus(mod, game) {
  const id = mod.mod_id ?? mod.id;
  return {
    id: "nexus-" + game + "-" + id,
    providerId: String(id),
    game,
    source: "nexus",
    title: cleanText(mod.name || mod.name_display, 140),
    author: cleanText(mod.uploaded_by || mod.author, 80) || "Unknown creator",
    description: cleanText(mod.summary || mod.description, 420),
    category: inferCategory(mod.name, mod.summary, []),
    tags: [],
    downloads: safeNumber(mod.mod_downloads || mod.downloads),
    date: mod.updated_timestamp ? new Date(Number(mod.updated_timestamp) * 1000).toISOString().slice(0, 10) : "",
    url: "https://www.nexusmods.com/" + GAME_CONFIG[game].nexusDomain + "/mods/" + id,
    thumbnail: mod.picture_url || "",
    version: cleanText(mod.version, 40),
    fileCount: null,
    download: { status: "provider_page", url: null, expiresAt: null }
  };
}
function normalizeModio(mod, game) {
  const gameId = mod.game_id || GAME_CONFIG[game].modioId;
  const nameId = mod.name_id;
  const link = nameId ? "https://mod.io/g/" + (game === "bas" ? "blade-and-sorcery" : "bonelab") + "/m/" + nameId : "https://mod.io/search/mods/" + mod.id;
  return {
    id: "modio-" + game + "-" + mod.id,
    providerId: String(mod.id),
    game,
    source: "modio",
    title: cleanText(mod.name, 140),
    author: cleanText(mod.submitted_by?.username || mod.submitted_by?.display_name, 80) || "Unknown creator",
    description: cleanText(mod.summary || mod.description, 420),
    category: inferCategory(mod.name, mod.summary, Array.isArray(mod.tags) ? mod.tags.map(t => t.name) : []),
    tags: Array.isArray(mod.tags) ? mod.tags.map(t => cleanText(t.name, 32)).filter(Boolean).slice(0, 8) : [],
    downloads: safeNumber(mod.stats?.downloads_total),
    date: mod.date_updated ? new Date(Number(mod.date_updated) * 1000).toISOString().slice(0, 10) : "",
    url: link,
    thumbnail: mod.logo?.thumb_320x180 || mod.logo?.original || "",
    version: cleanText(mod.modfile?.version || "", 40),
    fileCount: null,
    download: mod.modfile?.download?.binary_url
      ? { status: "direct", url: mod.modfile.download.binary_url, expiresAt: mod.modfile.download.date_expires || null }
      : { status: "provider_page", url: null, expiresAt: null }
  };
}
function rankLocally(mods, query) {
  const terms = cleanText(query, 100).toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return mods;
  return mods.map(mod => {
    const title = (mod.title || "").toLowerCase();
    const haystack = [title, mod.author, mod.description, mod.category, ...(mod.tags || [])].join(" ").toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (title === term) score += 5;
      else if (title.includes(term)) score += 3;
      else if (haystack.includes(term)) score += 1;
    }
    return { ...mod, relevance: score / (terms.length * 5) };
  }).filter(mod => mod.relevance > 0).sort((a, b) => b.relevance - a.relevance || b.downloads - a.downloads);
}
async function nexusSearch(game, query, limit, apiKey) {
  const domain = GAME_CONFIG[game].nexusDomain;
  const headers = nexusHeaders(apiKey);
  if (!headers.apikey) throw new Error("Nexus application API key is not configured.");
  const endpoints = query
    ? ["trending.json", "latest_added.json"]
    : ["trending.json", "latest_added.json"];
  const results = await Promise.allSettled(endpoints.map(endpoint =>
    requestJson("https://api.nexusmods.com/v1/games/" + domain + "/mods/" + endpoint + "?period=1m", headers)
  ));
  const mods = [];
  const errors = [];
  for (const result of results) {
    if (result.status === "fulfilled") {
      const rows = Array.isArray(result.value) ? result.value : (result.value?.mods || []);
      rows.forEach(row => mods.push(normalizeNexus(row, game)));
    } else errors.push(result.reason.message);
  }
  const unique = [...new Map(mods.map(m => [m.id, m])).values()];
  const ranked = rankLocally(unique, query);
  if (!unique.length && errors.length) throw new Error(errors[0]);
  return ranked.slice(0, limit);
}
async function modioSearch(game, query, limit, credentials = {}) {
  const cfg = modioConfig(game, credentials);
  if (!cfg) throw new Error("mod.io API key or game ID is not configured.");
  const url = new URL(cfg.base + "/games/" + encodeURIComponent(cfg.gameId) + "/mods");
  url.searchParams.set("api_key", cfg.key);
  url.searchParams.set("_limit", String(Math.min(limit, 100)));
  url.searchParams.set("_sort", "-downloads_total");
  if (query) url.searchParams.set("_q", query);
  const data = await requestJson(url.toString(), { Accept: "application/json", "X-Modio-Platform": "windows" });
  const rows = Array.isArray(data.data) ? data.data : [];
  return rows.map(row => normalizeModio(row, game));
}
module.exports = { GAME_CONFIG, json, cleanText, requestJson, nexusHeaders, modioConfig, nexusConfigured, providerStatus, normalizeNexus, normalizeModio, rankLocally, nexusSearch, modioSearch };

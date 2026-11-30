const GAME_CONFIG = {
  bas: { nexusDomain: "bladeandsorcery", modioId: process.env.MODIO_BAS_GAME_ID },
  bonelab: { nexusDomain: "bonelab", modioId: process.env.MODIO_BONELAB_GAME_ID || "3809" }
};

function cors(req, res) {
  const origin = req.headers.origin || "";
  const allowed = new Set(["http://tauri.localhost", "https://tauri.localhost", "http://localhost:1420", "http://127.0.0.1:1420"]);
  if (allowed.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Nexus-API-Key, X-Modio-API-Key, X-Modio-Bas-Game-Id, X-Modio-Bonelab-Game-Id");
    res.setHeader("Access-Control-Max-Age", "86400");
  }
}
function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store");
  res.end(JSON.stringify(body));
}
function cleanText(value, max = 500) {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
function safeDate(value, unixSeconds = false) {
  if (value === null || value === undefined || value === "") return "";
  const parsed = new Date(unixSeconds ? Number(value) * 1000 : value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}
function secureUrl(value) {
  try {
    const parsed = new URL(String(value || ""));
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch { return ""; }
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
function nexusHeaders(apiKey = "") {
  const headers = {
    "Application-Name": "MMVR",
    "Application-Version": "0.2.0",
    Accept: "application/json",
    "Content-Type": "application/json"
  };
  const key = apiKey || process.env.NEXUS_API_KEY || "";
  if (key) headers.apikey = key;
  return headers;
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
// Nexus GraphQL exposes public mod search without authentication. A key is optional for endpoints that require account access or direct downloads.
function nexusConfigured(apiKey = "") { return true; }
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
  const id = mod.modId ?? mod.mod_id ?? mod.id;
  return {
    id: "nexus-" + game + "-" + id,
    providerId: String(id),
    game,
    source: "nexus",
    title: cleanText(mod.name || mod.name_display, 140),
    author: cleanText(mod.author || mod.uploaded_by, 80) || "Unknown creator",
    description: cleanText(mod.summary || mod.description, 420),
    category: inferCategory(mod.name, mod.summary, [mod.category]),
    tags: mod.category ? [cleanText(mod.category, 32)] : [],
    downloads: safeNumber(mod.downloads || mod.mod_downloads),
    date: safeDate(mod.updatedAt) || safeDate(mod.updated_timestamp, true),
    url: "https://www.nexusmods.com/" + GAME_CONFIG[game].nexusDomain + "/mods/" + id,
    thumbnail: secureUrl(mod.pictureUrl || mod.picture_url),
    version: cleanText(mod.version, 40),
    fileCount: null,
    gameId: mod.gameId || null,
    directDownloadEnabled: Boolean(mod.directDownloadEnabled),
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
    date: safeDate(mod.date_updated, true),
    url: link,
    thumbnail: secureUrl(mod.logo?.thumb_320x180 || mod.logo?.original),
    version: cleanText(mod.modfile?.version || "", 40),
    fileCount: null,
    download: secureUrl(mod.modfile?.download?.binary_url)
      ? { status: "direct", url: secureUrl(mod.modfile.download.binary_url), expiresAt: mod.modfile.download.date_expires || null }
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
async function requestNexusGraphQL(query, variables = {}, apiKey = "") {
  const response = await fetch("https://api.nexusmods.com/v2/graphql", {
    method: "POST",
    headers: nexusHeaders(apiKey),
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(12000)
  });
  const raw = await response.text();
  let payload;
  try { payload = raw ? JSON.parse(raw) : {}; } catch { throw new Error("Nexus returned an unreadable GraphQL response."); }
  if (!response.ok || payload.errors?.length) {
    const message = payload.errors?.[0]?.message || "Nexus GraphQL request failed (" + response.status + ").";
    const error = new Error(cleanText(message, 180));
    error.status = response.status;
    throw error;
  }
  return payload.data || {};
}
async function nexusSearch(game, query, limit, apiKey = "") {
  const filter = {
    op: "AND",
    gameDomainName: [{ value: GAME_CONFIG[game].nexusDomain, op: "EQUALS" }],
    adultContent: [{ value: false, op: "EQUALS" }]
  };
  if (query) filter.nameStemmed = [{ value: query, op: "MATCHES" }];
  const gql = `query MMVRModSearch($filter: ModsFilter, $sort: [ModsSort!], $count: Int) {
    mods(filter: $filter, sort: $sort, count: $count) {
      nodes { id modId gameId name author category summary pictureUrl downloads updatedAt version directDownloadEnabled }
      totalCount
    }
  }`;
  const sort = query
    ? [{ relevance: { direction: "DESC" } }, { downloads: { direction: "DESC" } }]
    : [{ downloads: { direction: "DESC" } }];
  const count = Math.min(limit, 50);
  let data = await requestNexusGraphQL(gql, { filter, sort, count }, apiKey);
  let rows = data.mods?.nodes || [];
  // Nexus token matching can be overly strict for short phrases and creator terminology.
  // Retry against the same game’s public catalogue, then rank locally against the full query.
  if (query && rows.length === 0) {
    const broadFilter = {
      op: "AND",
      gameDomainName: [{ value: GAME_CONFIG[game].nexusDomain, op: "EQUALS" }],
      adultContent: [{ value: false, op: "EQUALS" }]
    };
    const broad = await requestNexusGraphQL(gql, {
      filter: broadFilter,
      sort: [{ downloads: { direction: "DESC" } }],
      count
    }, apiKey);
    rows = rankLocally((broad.mods?.nodes || []).map(row => normalizeNexus(row, game)), query);
  } else {
    rows = rows.map(row => normalizeNexus(row, game));
  }
  return rows;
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
module.exports = { GAME_CONFIG, json, cors, cleanText, safeDate, secureUrl, requestJson, nexusHeaders, requestNexusGraphQL, modioConfig, nexusConfigured, providerStatus, normalizeNexus, normalizeModio, rankLocally, nexusSearch, modioSearch };

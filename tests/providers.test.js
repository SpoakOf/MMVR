const test = require("node:test");
const assert = require("node:assert/strict");
const {
  cleanText,
  safeDate,
  secureUrl,
  normalizeNexus,
  normalizeModio,
  nexusConfigured,
  nexusSearch,
  rankLocally,
  cors
} = require("../lib/providers");

test("cleanText strips markup and limits output", () => {
  assert.equal(cleanText("<b>Hello</b>   world", 11), "Hello world");
  assert.equal(cleanText("abcdefgh", 4), "abcd");
});

test("safeDate handles ISO dates, Unix seconds, and invalid input", () => {
  assert.equal(safeDate("2025-03-04T10:00:00Z"), "2025-03-04");
  assert.equal(safeDate(1741082400, true), "2025-03-04");
  assert.equal(safeDate("not-a-date"), "");
  assert.equal(safeDate(null), "");
});

test("secureUrl accepts HTTPS and rejects unsafe or malformed URLs", () => {
  assert.equal(secureUrl("https://example.com/file.zip"), "https://example.com/file.zip");
  assert.equal(secureUrl("http://example.com/file.zip"), "");
  assert.equal(secureUrl("javascript:alert(1)"), "");
  assert.equal(secureUrl("not a url"), "");
});

test("Nexus normalization produces stable game-scoped records", () => {
  const mod = normalizeNexus({
    modId: 123,
    name: "Test Blade",
    author: "Creator",
    summary: "A test weapon",
    downloads: 42,
    updatedAt: "2025-01-02T00:00:00Z",
    pictureUrl: "https://example.com/preview.jpg"
  }, "bas");
  assert.equal(mod.id, "nexus-bas-123");
  assert.equal(mod.title, "Test Blade");
  assert.equal(mod.category, "Weapons");
  assert.equal(mod.date, "2025-01-02");
  assert.equal(mod.thumbnail, "https://example.com/preview.jpg");
});

test("mod.io normalization ignores unsafe image URLs and malformed dates", () => {
  const mod = normalizeModio({
    id: 99,
    name: "Test Map",
    summary: "A custom arena",
    date_updated: "invalid",
    logo: { original: "javascript:alert(1)" }
  }, "bonelab");
  assert.equal(mod.id, "modio-bonelab-99");
  assert.equal(mod.category, "Maps");
  assert.equal(mod.date, "");
  assert.equal(mod.thumbnail, "");
});

test("local ranking favors title matches and removes unrelated results", () => {
  const ranked = rankLocally([
    { title: "Fire Sword", description: "A weapon", downloads: 10 },
    { title: "Forest Map", description: "A landscape", downloads: 100 }
  ], "fire sword");
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].title, "Fire Sword");
});

test("CORS allows the Tauri desktop origin but rejects unknown origins", () => {
  const headers = {};
  const response = { setHeader: (name, value) => { headers[name] = value; } };
  cors({ headers: { origin: "http://tauri.localhost" } }, response);
  assert.equal(headers["Access-Control-Allow-Origin"], "http://tauri.localhost");
  assert.match(headers["Access-Control-Allow-Headers"], /X-Nexus-API-Key/i);

  const rejected = {};
  cors({ headers: { origin: "https://untrusted.example" } }, {
    setHeader: (name, value) => { rejected[name] = value; }
  });
  assert.equal(rejected["Access-Control-Allow-Origin"], undefined);
});


test("Nexus public search is available without requiring a personal API key", () => {
  assert.equal(nexusConfigured(""), true);
});


test("Nexus GraphQL search calls the public API without requiring a key", async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url, options, payload: JSON.parse(options.body) };
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        data: {
          mods: {
            nodes: [{
              modId: 385,
              gameId: 1234,
              name: "Test Blade",
              author: "Creator",
              category: "Weapons",
              summary: "A test weapon",
              downloads: 25,
              updatedAt: "2026-01-02T00:00:00Z",
              pictureUrl: "https://example.com/test.jpg"
            }]
          }
        }
      })
    };
  };
  try {
    const results = await nexusSearch("bas", "blade", 10);
    assert.equal(request.url, "https://api.nexusmods.com/v2/graphql");
    assert.equal(request.payload.variables.filter.gameDomainName[0].value, "bladeandsorcery");
    assert.equal(request.payload.variables.filter.nameStemmed[0].value, "blade");
    assert.equal(results.length, 1);
    assert.equal(results[0].id, "nexus-bas-385");
    assert.equal(results[0].source, "nexus");
  } finally {
    global.fetch = originalFetch;
  }
});

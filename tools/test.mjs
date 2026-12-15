import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const JS_FILES = [
  "audio.js",
  "storage.js",
  "data/catalog.js",
  "systems/lumi.js",
  "systems/shop.js",
  "systems/spells.js",
  "systems/world.js",
  "systems/render.js",
  "ui/hud.js",
  "game.js",
  "tools/serve.js"
];

// 1. Syntax check across all JS modules
for (const rel of JS_FILES) {
  execFileSync(process.execPath, ["--check", path.join(ROOT, rel)], { stdio: "pipe" });
}

// 2. Unit tests for storage.js (offline engine + duration formatter)
const sb = { window: {}, Date, Math, Number, Array, Boolean, JSON };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "storage.js"), "utf8"), sb);
const S = sb.window.MagicStorage;
assert.equal(S.calculateOfflineProgress({ version: 1, savedAt: 0, lumiLevel: 0 }, 1e6), null);
assert.equal(S.calculateOfflineProgress({ version: 1, savedAt: 1000, lumiLevel: 1 }, 15000), null);
const lv1 = S.calculateOfflineProgress({ version: 1, savedAt: 0, lumiLevel: 1 }, 0, 1800);
assert.equal(lv1.harvests, 240);
assert.equal(lv1.totalCarrots, 240);
const cap = S.calculateOfflineProgress({ version: 1, savedAt: 0, lumiLevel: 1 }, 0, 86400);
assert.equal(cap.capped, true);
assert.equal(cap.capHours, 2);
assert.equal(cap.effectiveSec, 7200);
const lv3 = S.calculateOfflineProgress({ version: 1, savedAt: 0, lumiLevel: 3 }, 0, 1800);
assert.ok(lv3.goldenHarvests > 0 && lv3.totalCarrots > lv3.harvests);
assert.equal(S.formatDuration(8100), "2h 15m");
assert.equal(S.formatDuration(45), "45s");

// 2b. Save migration v1 -> v2 + maxMana preservation
const memStore = new Map();
const migSb = {
  window: {},
  Date,
  Math,
  Number,
  Array,
  Boolean,
  JSON,
  localStorage: {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k)
  }
};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "storage.js"), "utf8"), migSb);
const MS = migSb.window.MagicStorage;
memStore.set(MS.STORAGE_KEY, JSON.stringify({
  version: 1,
  savedAt: 1000,
  carrots: 12,
  mana: 80,
  lumiLevel: 1
}));
const migrated = MS.loadState();
assert.equal(migrated.coins, 0);
assert.equal(JSON.stringify(migrated.unlockedSpells), JSON.stringify(["bloom"]));
assert.equal(JSON.stringify(migrated.upgrades), JSON.stringify({ boots: 0, staff: 0, amulet: 0 }));
assert.equal(migrated.maxMana, 100);
MS.saveState({
  carrots: 5,
  coins: 40,
  mana: 145,
  maxMana: 150,
  unlockedSpells: ["bloom", "gust"],
  upgrades: { boots: 1, staff: 2, amulet: 0 }
});
const v2Loaded = MS.loadState();
assert.equal(v2Loaded.version, 2);
assert.equal(v2Loaded.coins, 40);
assert.equal(v2Loaded.maxMana, 150);
assert.equal(v2Loaded.mana, 145);
assert.equal(JSON.stringify(v2Loaded.unlockedSpells), JSON.stringify(["bloom", "gust"]));

// 3. Catalog + asset integrity check
const catSb = { globalThis: {} };
catSb.window = catSb.globalThis;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/catalog.js"), "utf8"), catSb);
const catalog = catSb.globalThis.HortaCatalog;
for (const relAsset of Object.values(catalog.ASSET_PATHS)) {
  const full = path.join(ROOT, relAsset);
  assert.ok(fs.existsSync(full), "Missing asset: " + relAsset);
  assert.ok(fs.statSync(full).size > 0, "Empty asset: " + relAsset);
}

// 3b. Unit tests for shop.js, spells.js, world.js
const sysSb = { globalThis: {}, Math, Date, Number, Array, Object, Boolean };
sysSb.window = sysSb.globalThis;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/catalog.js"), "utf8"), sysSb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "systems/shop.js"), "utf8"), sysSb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "systems/spells.js"), "utf8"), sysSb);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "systems/world.js"), "utf8"), sysSb);

const Shop = sysSb.globalThis.HortaShop;
const Spells = sysSb.globalThis.HortaSpells;
const World = sysSb.globalThis.HortaWorld;
const Cat = sysSb.globalThis.HortaCatalog;

const testState = {
  player: {
    x: 800,
    y: 500,
    speed: 255,
    mana: 100,
    maxMana: 100,
    manaRegen: 4,
    carrots: 15,
    coins: 0,
    spellsCast: 0,
    totalSold: 0,
    eventsCompleted: 0,
    petsGiven: 0,
    unlockedSpells: ["bloom"],
    upgrades: { boots: 0, staff: 0, amulet: 0 },
    spellRadiusBonus: 0,
    bonusCarrotChance: 0,
    spellCooldown: 0,
    maxSpellCooldown: 2.5
  },
  wisp: { level: 0 },
  lessonMastered: false,
  plots: [
    { id: 0, x: 750, y: 500, stage: "ripe", timer: 0, popAnim: 0 },
    { id: 1, x: 850, y: 500, stage: "golden", timer: 0, popAnim: 0 }
  ],
  spells: Spells.createSpellState(),
  world: World.createWorldState(Cat),
  spellRings: [],
  particles: []
};

assert.equal(Spells.castSpell(testState, "gust", {}), false);
const sold = Shop.sellCarrots(testState, 12);
assert.equal(sold.sold, 12);
assert.equal(sold.earned, 24);
assert.equal(testState.player.carrots, 3);
assert.equal(testState.player.coins, 24);

const buyFail = Shop.buyItem(testState, "spell_starfall", {});
assert.equal(buyFail.ok, false);
assert.equal(buyFail.reason, "coins");

const buyGust = Shop.buyItem(testState, "spell_gust", {});
assert.equal(buyGust.ok, true);
assert.ok(Spells.isUnlocked(testState, "gust"));

let harvestedCount = 0;
assert.equal(Spells.castSpell(testState, "gust", {
  harvestPlot: (p) => { p.stage = "empty"; harvestedCount++; return true; }
}), true);
assert.equal(harvestedCount, 2);

const buyBoots = Shop.buyItem(testState, "boots", {});
assert.equal(buyBoots.ok, false); // only 4 coins left
testState.player.coins = 200;
assert.equal(Shop.buyItem(testState, "boots", {}).ok, true);
assert.equal(Shop.buyItem(testState, "boots", {}).ok, true);
assert.equal(Shop.buyItem(testState, "boots", {}).ok, true);
assert.equal(Shop.buyItem(testState, "boots", {}).reason, "maxed");
assert.equal(testState.player.speed, 360);

assert.equal(Shop.buyItem(testState, "spell_starfall", {}).ok, true);
assert.equal(Spells.castSpell(testState, "starfall", {}), true);
assert.ok(testState.spells.starfallTimer > 0);
assert.ok(World.getGrowthMultiplier(testState) >= 2.5);

World.triggerEvent(testState, "meteor_shower", {});
assert.equal(testState.world.event.active, "meteor_shower");
assert.ok(testState.world.event.starShards.length >= 1);
const shardId = testState.world.event.starShards[0].id;
const coinsBeforeShard = testState.player.coins;
assert.equal(World.collectStarShard(testState, shardId, {}), true);
assert.equal(testState.player.coins, coinsBeforeShard + 10);

World.updateWorld(testState, 0.5, {});
assert.ok(testState.world.wind.leaves.length > 0);

// 4. Static HTTP 200 smoke test across all app files and PNG assets
const pngs = fs.readdirSync(path.join(ROOT, "assets")).map((f) => "/assets/" + f);
const urls = ["/index.html", "/style.css", ...JS_FILES.filter((f) => !f.startsWith("tools/")).map((f) => "/" + f), ...pngs];
const srv = http.createServer((req, res) => {
  const rel = req.url === "/" ? "index.html" : req.url.replace(/^\/+/, "");
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp)) {
    res.writeHead(404);
    return res.end("not found");
  }
  res.writeHead(200);
  fs.createReadStream(fp).pipe(res);
});

await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
try {
  const port = srv.address().port;
  for (const u of urls) {
    const r = await fetch("http://127.0.0.1:" + port + u);
    const buf = Buffer.from(await r.arrayBuffer());
    assert.equal(r.status, 200, "HTTP error on " + u);
    assert.ok(buf.length > 0, "Empty HTTP body on " + u);
  }
} finally {
  srv.close();
}

console.log(`ALL_TESTS_OK js=${JS_FILES.length} http=${urls.length} lv1=${lv1.totalCarrots} lv3=${lv3.totalCarrots}`);

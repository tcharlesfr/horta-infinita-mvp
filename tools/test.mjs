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

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const patchPath = path.join(__dirname, "../../assets/client_patches/80-dawgcord-badge-details.js");
const source = fs.readFileSync(patchPath, "utf8");

test("badge announcement content assets are rewritten to the upstream CDN", () => {
  assert.match(source, /https:\/\/cdn\.discordapp\.com/);
  assert.match(source, /url\.pathname\.startsWith\(\"\/content-assets\/\"\)/);
  assert.match(source, /rewriteContentAssetSrcset/);
});

test("repair is limited to the new badge announcement and hides missing upstream images", () => {
  assert.match(source, /new badges just dropped/);
  assert.match(source, /browse badges/);
  assert.match(source, /image\.style\.display = \"none\"/);
});

/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadModule } = require("./helpers/route-harness.cjs");

const GTA = "1402418714716143646";
const OURS = "1430000000000000002";
const OVERWATCH_OLD = "356875221078245376";
const OVERWATCH = "1402418000000000077";
const hash = (n) => String(n).repeat(32).slice(0, 32);
const plain = (value) => JSON.parse(JSON.stringify(value));

function setup(custom) {
    const assets = fs.mkdtempSync(path.join(os.tmpdir(), "dawgcord-dupes-"));
    const remote = [
        { id: GTA, name: "Grand Theft Auto V Legacy", icon_hash: hash("b"), cover_image_hash: hash("e"), executables: [{ name: "gta5.exe", os: "win32" }] },
        { id: OVERWATCH_OLD, name: "Overwatch", icon_hash: null, cover_image_hash: null, executables: [] },
        { id: OVERWATCH, name: "Overwatch", icon_hash: hash("c"), cover_image_hash: null, executables: [] },
        { id: "1402418000000000099", name: "Grand Theft Auto IV", icon_hash: hash("d"), executables: [] },
    ];
    fs.writeFileSync(path.join(assets, "detectable.json"), JSON.stringify(remote));
    const config = { externalRequests: { discordGames: false } };
    const util = { ASSETS_FOLDER: assets, Config: { get: () => config } };
    const globals = { fetch: async () => ({ ok: false, status: 404 }), AbortSignal, Promise, Map, Set };
    const discordApplications = loadModule("src/api/util/utility/discordApplications.ts", { "@spacebar/util": util }, globals);
    return loadModule(
        "src/api/util/utility/games.ts",
        {
            "@spacebar/util": util,
            "@spacebar/database": { CustomGame: { find: async () => custom } },
            "./discordApplications": discordApplications,
        },
        globals,
    ).DetectableGames;
}

test("a game the admins added replaces discord's game with the same name wherever games are picked", async () => {
    const games = setup([{ id: OURS, name: "Grand Theft Auto V Legacy ", aliases: [], icon_hash: hash("1"), cover_image_hash: hash("2") }]);
    const found = plain(await games.search("grand theft auto v"));
    assert.deepEqual(
        found.map((game) => game.id),
        [OURS],
    );
    assert.deepEqual(
        plain(await games.search("grand theft"))
            .map((game) => game.id)
            .sort(),
        ["1402418000000000099", OURS],
    );
    const { games: detectable } = await games.load();
    assert.ok(
        detectable.some((game) => game.id === GTA),
        "detection keeps discord's entry and its executables",
    );
    assert.equal(plain(await games.resolve([GTA]))[0].name, "Grand Theft Auto V Legacy", "profiles that already show discord's entry keep it");
});

test("an alias of an added game also replaces discord's game", async () => {
    const games = setup([{ id: OURS, name: "GTA 5", aliases: ["Grand Theft Auto V Legacy"], icon_hash: hash("1"), cover_image_hash: null }]);
    assert.deepEqual(
        plain(await games.search("grand theft auto v")).map((game) => game.id),
        [OURS],
    );
});

test("discord's list naming two games the same shows one, the one with art", async () => {
    const games = setup([]);
    assert.deepEqual(
        plain(await games.search("overwatch")).map((game) => game.id),
        [OVERWATCH],
    );
});

test("suggested games follow discord's current names", async () => {
    const games = setup([]);
    const suggested = plain(await games.suggested());
    assert.ok(suggested.includes(OVERWATCH));
    assert.ok(suggested.includes(GTA));
    assert.equal(new Set(suggested).size, suggested.length);
});

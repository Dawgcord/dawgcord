/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadModule } = require("./helpers/route-harness.cjs");

const FORZA = "905961880789590076";
const MINECRAFT = "1402418491272986635";
const CUSTOM = "1430000000000000001";
const UNKNOWN = "1111111111111111111";
const icon = (n) => String(n).repeat(32).slice(0, 32);
const plain = (value) => JSON.parse(JSON.stringify(value));

function setup({ external = true, discord = {} } = {}) {
    const assets = fs.mkdtempSync(path.join(os.tmpdir(), "dawgcord-games-"));
    const requests = [];
    const fetch = async (url) => {
        requests.push(url);
        const match = /applications\/(\d+)\/(rpc|assets)$/.exec(url);
        const body = match && discord[`${match[2]}:${match[1]}`];
        return body
            ? { ok: true, status: 200, headers: new Map(), json: async () => body, body: null }
            : { ok: false, status: 404, headers: new Map(), json: async () => null, body: { cancel: async () => {} } };
    };
    const config = { externalRequests: { discordGames: external } };
    const util = { ASSETS_FOLDER: assets, Config: { get: () => config } };
    const globals = { fetch, AbortSignal, Promise, Map, Set };
    const discordApplications = loadModule("src/api/util/utility/discordApplications.ts", { "@spacebar/util": util }, globals);
    discordApplications.DiscordApplications.resetForTests();
    const remote = [
        { id: FORZA, name: "Forza Horizon 5", icon_hash: icon("a"), executables: [] },
        { id: MINECRAFT, name: "Minecraft", icon_hash: icon("b"), cover_image_hash: icon("c"), executables: [] },
    ];
    fs.writeFileSync(path.join(assets, "detectable.json"), JSON.stringify(remote));
    const customGame = { id: CUSTOM, name: "Our Game", aliases: [], icon_hash: icon("d"), cover_image_hash: null };
    const games = loadModule(
        "src/api/util/utility/games.ts",
        {
            "@spacebar/util": util,
            "@spacebar/database": { CustomGame: { find: async () => [customGame] } },
            "./discordApplications": discordApplications,
        },
        globals,
    );
    return { games: games.DetectableGames, discord: discordApplications.DiscordApplications, requests };
}

test("a discord game without cover art in the detectable list gets its cover from discord's public application info", async () => {
    const { games, requests } = setup({ discord: { [`rpc:${FORZA}`]: { id: FORZA, name: "Forza Horizon 5", icon: icon("a"), cover_image: icon("e") } } });
    const { byId } = await games.load();
    const [forza, minecraft] = await games.withDiscordMedia([byId.get(FORZA), byId.get(MINECRAFT)]);
    assert.deepEqual(plain(games.toGame(forza).media.cover), { type: "hash", value: icon("e") });
    assert.deepEqual(plain(games.toGame(minecraft).media.cover), { type: "hash", value: icon("c") });
    assert.deepEqual(plain(requests), [`https://discord.com/api/v10/applications/${FORZA}/rpc`]);
});

test("the icon stands in for the cover when discord has no cover art either, and custom games never go to discord", async () => {
    const { games, requests } = setup();
    const { byId } = await games.load();
    const [forza, own] = await games.withDiscordMedia([byId.get(FORZA), byId.get(CUSTOM)]);
    assert.deepEqual(plain(games.toGame(forza).media.cover), { type: "hash", value: icon("a") });
    assert.deepEqual(plain(games.toGame(own).media.cover), { type: "hash", value: icon("d") });
    assert.ok(requests.every((url) => !url.includes(CUSTOM)));
});

test("discord lookups are cached, including misses, and stay off when the instance turns discord games off", async () => {
    const on = setup();
    await on.discord.get([UNKNOWN]);
    await on.discord.get([UNKNOWN]);
    assert.equal(on.requests.length, 1);
    const off = setup({ external: false });
    const found = await off.discord.get([FORZA]);
    assert.equal(found.size, 0);
    assert.equal(off.requests.length, 0);
});

test("only well-formed application data is kept", async () => {
    const { discord } = setup({
        discord: {
            [`rpc:${FORZA}`]: { id: FORZA, name: "Forza Horizon 5", icon: "../../etc/passwd", cover_image: icon("f"), flags: "x" },
            [`rpc:${UNKNOWN}`]: { id: "999", name: "spoofed" },
            [`assets:${FORZA}`]: [
                { id: "678570877650075648", name: "lg", type: 1 },
                { id: "../x", name: "bad" },
            ],
        },
    });
    const found = await discord.get([FORZA, UNKNOWN, "not-an-id"]);
    assert.equal(found.get(FORZA).icon, null);
    assert.equal(found.get(FORZA).cover_image, icon("f"));
    assert.equal(found.get(FORZA).flags, 0);
    assert.equal(found.has(UNKNOWN), false);
    assert.deepEqual(plain(await discord.assets(FORZA)), [{ id: "678570877650075648", name: "lg", type: 1 }]);
});

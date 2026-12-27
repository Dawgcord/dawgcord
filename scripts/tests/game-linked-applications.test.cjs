/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadModule, loadRoutes } = require("./helpers/route-harness.cjs");

const SEA = "1402418082366095493";
const SEA_APP = "535371564850479134";
const BARE = "1402418000000000001";
const BARE_APP = "400000000000000001";
const ICON = "1a71e40399e3d8b311b9455dd8ca28d9";
const COVER = "86063edbb616678ac902da022247344e";
const APP_ICON = "0123456789abcdef0123456789abcdef";
const plain = (value) => JSON.parse(JSON.stringify(value));

const remote = [
    { id: SEA, name: "Sea of Thieves", icon_hash: ICON, cover_image_hash: COVER, linked_applications: [{ id: SEA_APP, type: 1 }], executables: [] },
    { id: BARE, name: "Bare Game", icon_hash: null, cover_image_hash: null, linked_applications: [{ id: BARE_APP, type: 1 }], executables: [] },
];

function setup(discord = {}) {
    const assets = fs.mkdtempSync(path.join(os.tmpdir(), "dawgcord-linked-"));
    fs.writeFileSync(path.join(assets, "detectable.json"), JSON.stringify(remote));
    const requests = [];
    const fetch = async (url) => {
        requests.push(url);
        const match = /applications\/(\d+)\/rpc$/.exec(url);
        const body = match && discord[match[1]];
        return body
            ? { ok: true, status: 200, headers: new Map(), json: async () => body, body: null }
            : { ok: false, status: 404, headers: new Map(), json: async () => null, body: { cancel: async () => {} } };
    };
    const config = { externalRequests: { discordGames: true } };
    const util = { ASSETS_FOLDER: assets, Config: { get: () => config } };
    const globals = { fetch, AbortSignal, Promise, Map, Set };
    const discordApplications = loadModule("src/api/util/utility/discordApplications.ts", { "@spacebar/util": util }, globals);
    discordApplications.DiscordApplications.resetForTests();
    const games = loadModule(
        "src/api/util/utility/games.ts",
        { "@spacebar/util": util, "@spacebar/database": { CustomGame: { find: async () => [] } }, "./discordApplications": discordApplications },
        globals,
    ).DetectableGames;
    return { assets, games, requests };
}

test("a game's older linked application id resolves to the game, keeping the id that was asked for", async () => {
    const { games } = setup({ [SEA_APP]: { id: SEA_APP, name: "Sea of Thieves", icon: null, description: "Pirates." } });
    const [sea] = await games.withDiscordMedia(await games.resolve([SEA_APP]), 1);
    const game = plain(games.toGame(sea));
    assert.equal(game.id, SEA_APP);
    assert.deepEqual(game.media.cover, { type: "hash", value: COVER });
    assert.deepEqual(game.media.icon, { type: "hash", value: ICON });
    assert.equal(game.cover_image_hash, COVER);
    assert.equal(game.icon_hash, ICON);
    assert.equal(game.description, "Pirates.");
});

test("a game without art borrows its linked application's icon", async () => {
    const { games, requests } = setup({ [BARE_APP]: { id: BARE_APP, name: "Bare Game", icon: APP_ICON } });
    const [bare] = await games.withDiscordMedia(await games.resolve([BARE]), 1);
    assert.deepEqual(plain(games.toGame(bare).media.cover), { type: "hash", value: APP_ICON });
    assert.ok(requests.some((url) => url.endsWith(`/applications/${BARE_APP}/rpc`)));
});

test("unknown ids still resolve to nothing", async () => {
    const { games } = setup();
    assert.deepEqual(await games.resolve(["1111111111111111111"]), []);
});

test("the cdn serves a game's art under its linked application id and the other way round", async () => {
    const { assets } = setup();
    const art = loadModule("src/cdn/util/gameArt.ts", { "@spacebar/util": { ASSETS_FOLDER: assets } });
    const stored = new Map([
        [`app-icons/${SEA}/${COVER}`, Buffer.from("sea-cover")],
        [`app-icons/${BARE_APP}/${APP_ICON}`, Buffer.from("bare-icon")],
    ]);
    const asked = [];
    const util = {
        storage: { get: async (key) => stored.get(key) ?? null },
        internalUpload: (fn) => fn,
        setCacheControl: () => undefined,
        setCacheControlNotFound: (_req, res) => res.status(404).send("missing"),
        fetchUpstreamAsset: async (key) => {
            asked.push(key);
            return stored.get(key) ?? null;
        },
        gameArtCandidates: art.gameArtCandidates,
    };
    const routes = loadRoutes("src/cdn/routes/app-icons.ts", {
        "../util": util,
        "@spacebar/api/util/utility/games": { fallbackGameArtHash: () => "f".repeat(32) },
        "file-type": { fileTypeFromBuffer: async () => ({ mime: "image/png" }) },
        "lambert-server/HTTPError": { HTTPError: Error },
        "@spacebar/util": { Config: { get: () => ({}) } },
    });
    const get = async (id, hash) => {
        const res = {
            code: 200,
            body: null,
            set() {},
            status(code) {
                this.code = code;
                return this;
            },
            send(body) {
                this.body = body;
                return this;
            },
        };
        await routes["GET /:guild_id/:hash"]({ params: { guild_id: id, hash: `${hash}.webp` } }, res);
        return res;
    };
    assert.equal(String((await get(SEA_APP, COVER)).body), "sea-cover");
    assert.equal(String((await get(BARE, APP_ICON)).body), "bare-icon");
    assert.equal((await get("1111111111111111111", COVER)).code, 404);
    assert.ok(asked.includes(`app-icons/${SEA_APP}/${COVER}`));
});

test("a game icon discord no longer has is replaced by the game's other art, and the answer is remembered", async () => {
    const { assets } = setup();
    const art = loadModule("src/cdn/util/gameArt.ts", { "@spacebar/util": { ASSETS_FOLDER: assets } });
    const stored = new Map([[`app-icons/${SEA}/${COVER}`, Buffer.from("sea-cover")]]);
    const asked = [];
    const util = {
        storage: { get: async (key) => stored.get(key) ?? null },
        internalUpload: (fn) => fn,
        setCacheControl: () => undefined,
        setCacheControlNotFound: (_req, res) => res.status(404).send("missing"),
        fetchUpstreamAsset: async (key) => {
            asked.push(key);
            return stored.get(key) ?? null;
        },
        gameArtCandidates: art.gameArtCandidates,
    };
    const routes = loadRoutes("src/cdn/routes/app-icons.ts", {
        "../util": util,
        "@spacebar/api/util/utility/games": { fallbackGameArtHash: () => "f".repeat(32) },
        "file-type": { fileTypeFromBuffer: async () => ({ mime: "image/png" }) },
        "lambert-server/HTTPError": { HTTPError: Error },
        "@spacebar/util": { Config: { get: () => ({}) } },
    });
    const get = async (id, hash) => {
        const res = {
            code: 200,
            body: null,
            set() {},
            status(code) {
                this.code = code;
                return this;
            },
            send(body) {
                this.body = body;
                return this;
            },
        };
        await routes["GET /:guild_id/:hash"]({ params: { guild_id: id, hash: `${hash}.png` } }, res);
        return res;
    };
    assert.equal(String((await get(SEA, ICON)).body), "sea-cover");
    assert.deepEqual(plain(asked), [`app-icons/${SEA}/${ICON}`, `app-icons/${SEA_APP}/${ICON}`, `app-icons/${SEA}/${COVER}`]);
    assert.equal(String((await get(SEA, ICON)).body), "sea-cover");
    assert.equal(asked.length, 3);
    assert.equal((await get(BARE, APP_ICON)).code, 404);
});

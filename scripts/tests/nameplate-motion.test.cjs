/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { loadModule, loadRoutes } = require("./helpers/route-harness.cjs");

const hasFfmpeg = spawnSync(process.env.FFMPEG_PATH || "ffmpeg", ["-version"]).status === 0;

function makeWebm() {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "np-")), "in.webm");
    spawnSync("ffmpeg", [
        "-loglevel",
        "error",
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc=s=600x120:d=1:r=20,format=yuva420p,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lt(X,300),0,255)'",
        "-c:v",
        "libvpx-vp9",
        "-pix_fmt",
        "yuva420p",
        "-auto-alt-ref",
        "0",
        file,
    ]);
    return fs.readFileSync(file);
}

function setup(stored, upstream = {}) {
    const motion = loadModule("src/cdn/util/nameplateMotion.ts", {}, { setTimeout, clearTimeout, Promise, Map, Buffer, process });
    const saved = {};
    const routes = loadRoutes("src/cdn/routes/assets/collectibles.ts", {
        "../../util": {
            storage: { get: async (key) => saved[key] ?? stored[key] ?? null, set: async (key, value) => (saved[key] = value) },
            setCacheControl: () => undefined,
            setCacheControlNotFound: (_req, res) => res.status(404).send("missing"),
            fetchUpstreamAsset: async (key) => upstream[key] ?? null,
            sendAsset: (res, data) => res.type("application/octet-stream").send(data),
            sendSvgAsRequested: async () => undefined,
            webmToAnimatedWebp: motion.webmToAnimatedWebp,
            isWebm: motion.isWebm,
        },
    });
    const get = async (asset) => {
        const res = {
            code: 200,
            kind: null,
            body: null,
            status(c) {
                this.code = c;
                return this;
            },
            type(k) {
                this.kind = k;
                return this;
            },
            send(b) {
                this.body = b;
                return this;
            },
        };
        await routes["GET /*path"]({ params: { path: asset.split("/") } }, res);
        return res;
    };
    return { get, saved };
}

test("a moving nameplate's WebM comes back as an animated WebP that keeps its see-through part", { skip: !hasFfmpeg && "ffmpeg missing" }, async () => {
    const webm = makeWebm();
    const { get, saved } = setup({ "collectibles-shop/42/video": webm });
    const res = await get("nameplates/custom/42/asset.webp");
    assert.equal(res.kind, "image/webp");
    assert.equal(res.body.subarray(0, 4).toString(), "RIFF");
    assert.equal(res.body.subarray(8, 12).toString(), "WEBP");
    assert.ok(res.body.includes(Buffer.from("ANIM")), "animated");
    assert.ok(res.body.includes(Buffer.from("ALPH")) || res.body.includes(Buffer.from("VP8L")), "keeps transparency");
    assert.ok(saved["collectibles-motion/nameplates/custom/42/asset.webp"], "cached");
});

test("Discord's nameplates are converted from their upstream WebM, and GIF uploads are sent as they are", { skip: !hasFfmpeg && "ffmpeg missing" }, async () => {
    const webm = makeWebm();
    const gif = Buffer.from("GIF89a....");
    const { get } = setup({ "collectibles-shop/7/animated": gif }, { "collectibles-assets-upstream/nameplates/nameplates_v3/koi/asset.webm": webm });
    assert.equal((await get("nameplates/nameplates_v3/koi/asset.webp")).kind, "image/webp");
    const custom = await get("nameplates/custom/7/asset.webp");
    assert.deepEqual(custom.body, gif);
    assert.equal((await get("nameplates/custom/8/asset.webp")).code, 404);
});

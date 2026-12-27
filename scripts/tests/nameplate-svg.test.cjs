/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { loadRoutes } = require("./helpers/route-harness.cjs");

const raster = (() => {
    const module = { exports: {} };
    const source = fs.readFileSync("src/cdn/util/rasterizeSvg.ts", "utf8");
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, {
        module,
        exports: module.exports,
        Buffer,
        Map,
        require,
    });
    return module.exports;
})();

const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="100"><rect width="400" height="100" fill="#5865f2"/></svg>');
const PNG = Buffer.from("89504e470d0a1a0a", "hex");

function setup(stored) {
    const routes = loadRoutes("src/cdn/routes/assets/collectibles.ts", {
        "../../util": {
            storage: { get: async (key) => stored[key] ?? null },
            setCacheControl: () => undefined,
            setCacheControlNotFound: (_req, res) => res.status(404).send("missing"),
            fetchUpstreamAsset: async () => null,
            sendAsset: (res, data) => res.type("application/octet-stream").send(data),
            sendSvgAsRequested: raster.sendSvgAsRequested,
        },
    });
    return async (path) => {
        const res = {
            code: 200,
            kind: null,
            body: null,
            status(code) {
                this.code = code;
                return this;
            },
            type(kind) {
                this.kind = kind;
                return this;
            },
            send(body) {
                this.body = body;
                return this;
            },
        };
        await routes["GET /*path"]({ params: { path: path.split("/") } }, res);
        return res;
    };
}

test("a custom nameplate uploaded as SVG is served as a PNG that keeps its shape", async () => {
    const get = setup({ "collectibles-shop/123/static": SVG });
    const res = await get("nameplates/custom/123/static.png");
    assert.equal(res.kind, "image/png");
    const sharp = require("sharp");
    const meta = await sharp(res.body).metadata();
    assert.equal(meta.width, 1200);
    assert.equal(meta.height, 300);
});

test("other custom nameplates are served as stored", async () => {
    const get = setup({ "collectibles-shop/123/static": PNG });
    const res = await get("nameplates/custom/123/static.png");
    assert.equal(res.kind, "application/octet-stream");
    assert.deepEqual(res.body, PNG);
    assert.equal((await get("nameplates/custom/999/static.png")).code, 404);
});

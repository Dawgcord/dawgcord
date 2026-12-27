/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const load = () => {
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
};

const response = () => {
    const sent = {};
    const res = {
        type(value) {
            sent.type = value;
            return res;
        },
        send(body) {
            sent.body = body;
            return res;
        },
    };
    return { res, sent };
};

const badge = fs.readFileSync("assets/badge-icons/pride_transgender.svg");

test("an SVG badge asked for as .png comes back as a PNG of the asked size", async () => {
    const { sendSvgAsRequested } = load();
    const { res, sent } = response();
    await sendSvgAsRequested(res, "pride_transgender.png", badge, 96);
    assert.equal(sent.type, "image/png");
    assert.deepEqual([...sent.body.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const meta = await require("sharp")(sent.body).metadata();
    assert.equal(meta.width, 96);
    assert.equal(meta.height, 96);
});

test("a server tag drawn as SVG is rasterized at its size, and kept as SVG when SVG is asked for", async () => {
    const { sendSvgAsRequested } = load();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#5865f2" d="M3 2h10v1h1v10h-1v1H3v-1H2V3h1z"/></svg>`;
    const png = response();
    await sendSvgAsRequested(png.res, "abc123.png", svg, 32);
    assert.equal(png.sent.type, "image/png");
    assert.equal((await require("sharp")(png.sent.body).metadata()).width, 32);
    const plain = response();
    await sendSvgAsRequested(plain.res, "abc123.svg", svg, 32);
    assert.equal(plain.sent.type, "image/svg+xml");
    assert.equal(plain.sent.body, svg);
});

test("a broken SVG falls back to sending it as it is", async () => {
    const { sendSvgAsRequested } = load();
    const { res, sent } = response();
    await sendSvgAsRequested(res, "broken.png", "<svg", 32);
    assert.equal(sent.type, "image/svg+xml");
});

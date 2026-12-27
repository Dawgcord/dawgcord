const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const source = ts.transpileModule(fs.readFileSync("src/cdn/util/upstream.ts", "utf8"), {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
    },
}).outputText;

function load(fetchMock, records = new Map()) {
    const storage = {
        get: async (key) => records.get(key) ?? null,
        set: async (key, value) => records.set(key, Buffer.from(value)),
    };
    const module = { exports: {} };
    vm.runInNewContext(source, {
        module,
        exports: module.exports,
        Buffer,
        URL,
        AbortSignal,
        fetch: fetchMock,
        require(name) {
            if (name === "@spacebar/util") return { Config: { get: () => ({ externalRequests: { discordDecorations: true, discordAssetFallback: true } }) } };
            if (name === "../../util/config/types/ExternalRequestConfiguration") {
                return {
                    allowsCdnUpstream: (_policy, raw) => {
                        const url = new URL(raw);
                        return url.protocol === "https:" && url.hostname === "cdn.discordapp.com";
                    },
                };
            }
            if (name === "./Storage") return { storage };
            if (name === "file-type") return { fileTypeFromBuffer: async () => null };
            throw new Error(`Unexpected import: ${name}`);
        },
    });
    return { api: module.exports, records };
}

test("CDN asset proxy follows safe redirects to Discord's media CDN and caches bytes", async () => {
    const calls = [];
    const { api, records } = load(async (url, options) => {
        calls.push({ url: String(url), options });
        if (calls.length === 1) return new Response(null, { status: 302, headers: { location: "https://media.discordapp.net/assets/content/hash?size=1024" } });
        return new Response(Buffer.from("asset bytes"), { status: 200 });
    });

    const result = await api.fetchUpstreamAsset("content-assets/hash", "https://cdn.discordapp.com/assets/content/hash");
    assert.equal(result.toString(), "asset bytes");
    assert.equal(calls.length, 2);
    assert.equal(calls[0].options.redirect, "manual");
    assert.equal(calls[1].url, "https://media.discordapp.net/assets/content/hash?size=1024");
    assert.equal(records.get("content-assets/hash").toString(), "asset bytes");
});

test("CDN asset proxy refuses redirects outside the trusted Discord CDN hosts", async () => {
    const calls = [];
    const { api } = load(async (url, options) => {
        calls.push({ url: String(url), options });
        return new Response(null, { status: 302, headers: { location: "https://example.org/steal" } });
    });

    const result = await api.fetchUpstreamAsset("content-assets/unsafe", "https://cdn.discordapp.com/assets/content/unsafe");
    assert.equal(result, null);
    assert.equal(calls.length, 1, "the rejected redirect target must never be requested");
});

const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const source = ts.transpileModule(fs.readFileSync("src/cdn/routes/media/v1/collectibles-shop.ts", "utf8"), {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
    },
}).outputText;

function createRouter() {
    const routes = [];
    const router = {
        get(path, ...handlers) {
            routes.push({ method: "get", path, handlers });
            return router;
        },
        post(path, ...handlers) {
            routes.push({ method: "post", path, handlers });
            return router;
        },
        delete(path, ...handlers) {
            routes.push({ method: "delete", path, handlers });
            return router;
        },
    };
    return { router, routes };
}

test("missing collectible-effect hashes fall back to the legacy profile_effects CDN namespace", async () => {
    const attempted = [];
    const { router, routes } = createRouter();
    const payload = Buffer.from("profile effect bytes");
    const storage = {
        get: async () => null,
        exists: async () => false,
        set: async () => {},
        delete: async () => {},
    };
    class HTTPError extends Error {}

    const module = { exports: {} };
    vm.runInNewContext(source, {
        module,
        exports: module.exports,
        Buffer,
        URL,
        console,
        require(name) {
            if (name === "express") return { Router: () => router };
            if (name === "lambert-server/HTTPError") return { HTTPError };
            if (name === "file-type") return { fileTypeFromBuffer: async () => null };
            if (name === "@spacebar/util") return { Config: { get: () => ({ cdn: { endpointPublic: "https://dawgcord.lol/" } }) } };
            if (name === "../../../util") {
                return {
                    storage,
                    setCacheControl: (_req, _res, next) => next?.(),
                    setCacheControlNotFound: (_req, res) => res.status(404).end(),
                    internalUpload: (handler) => handler,
                    validateServerAuth: (_req, _res, next) => next?.(),
                    fetchUpstreamAsset: async (_path, url) => {
                        attempted.push(url);
                        return url.includes("/assets/profile_effects/") ? payload : null;
                    },
                    sendAsset: async (res, data) => res.send(data),
                };
            }
            return require(name);
        },
    });

    const hash = "a".repeat(64);
    const route = routes.find((item) => item.method === "get" && item.path === "/*path");
    assert.ok(route, "wildcard collectible asset route was registered");
    let sent;
    const response = {
        statusCode: 200,
        set() { return this; },
        status(code) { this.statusCode = code; return this; },
        send(data) { sent = Buffer.from(data); return this; },
        end() { return this; },
    };
    await route.handlers.at(-1)({ params: { path: [hash] } }, response);

    assert.deepEqual(attempted, [
        `https://cdn.discordapp.com/media/v1/collectibles-shop/${hash}`,
        `https://cdn.discordapp.com/assets/profile_effects/${hash}`,
    ]);
    assert.deepEqual(sent, payload);
});

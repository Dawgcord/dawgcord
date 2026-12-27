const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const bundleSource = fs.readFileSync("src/bundle/TestClient.ts", "utf8");
const envTemplate = bundleSource.match(/    const env = `<script>[\s\S]*?<\/script>`;/)?.[0];
assert.ok(envTemplate, "client environment template exists");

function browserEnv(overrides = {}) {
    const sandbox = {
        process: { env: overrides },
        json: JSON.stringify,
        base: {},
        client: { activityApplicationHost: "", loadingTips: [], loadingSvg: "", instanceName: "Dawgcord" },
        images: { icon: null, logo: null },
        helpUrl: () => null,
        Config: { get: () => ({ limits: { channel: { allowSlowmodeBypass: false, maxGroupDmRecipients: 10 }, e2ee: {} }, register: { email: { required: false } } }) },
        CUSTOM_CLAN_BADGE_PACK: "",
        CUSTOM_CLAN_BADGES: [],
    };
    const html = vm.runInNewContext(`(()=>{${envTemplate} return env;})()`, sandbox);
    const script = html.replace(/^<script>\s*/, "").replace(/<\/script>$/, "");
    const browser = { window: {}, location: { host: "dawgcord.lol", hostname: "dawgcord.lol", protocol: "https:", origin: "https://dawgcord.lol" }, Date };
    vm.runInNewContext(script, browser);
    return browser.window.GLOBAL_ENV;
}

test("separate hostnames appear in the live client environment", () => {
    const env = browserEnv({ API_DOMAIN: "api.dawgcord.lol", GATEWAY_DOMAIN: "gateway.dawgcord.lol", INVITE_DOMAIN: "invite.dawgcord.lol" });
    assert.equal(env.API_ENDPOINT, "//api.dawgcord.lol/api");
    assert.equal(env.GATEWAY_ENDPOINT, "wss://gateway.dawgcord.lol");
    assert.equal(env.GATEWAY_ALT_ENDPOINT, "wss://gateway.dawgcord.lol");
    assert.equal(env.INVITE_HOST, "invite.dawgcord.lol");
    assert.equal(env.CDN_HOST, "dawgcord.lol");
});

test("unset hostnames preserve the original same-origin behavior", () => {
    const env = browserEnv();
    assert.equal(env.API_ENDPOINT, "//dawgcord.lol/api");
    assert.equal(env.GATEWAY_ENDPOINT, "wss://dawgcord.lol");
    assert.equal(env.INVITE_HOST, "dawgcord.lol/invite");
});

function brandMessages(input, inviteHost) {
    const source = fs.readFileSync("client/plugins/fosscordBranding/messages.ts", "utf8");
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const module = { exports: {} };
    vm.runInNewContext(compiled, { module, exports: module.exports, window: { GLOBAL_ENV: { INSTANCE_NAME: "Dawgcord", INVITE_HOST: inviteHost } }, location: { host: "dawgcord.lol", protocol: "https:", origin: "https://dawgcord.lol" } });
    return module.exports.brandMessages(input);
}

test("Discord invite mentions follow custom short domain and preserve the invite code", () => {
    const branded = brandMessages({ invite: "Join https://discord.gg/abc123", short: "discord.gg/xyz987" }, "invite.dawgcord.lol");
    assert.equal(branded.invite, "Join https://invite.dawgcord.lol/abc123");
    assert.equal(branded.short, "invite.dawgcord.lol/xyz987");
});

test("old invite URL style remains when no custom domain is specified", () => {
    const branded = brandMessages({ invite: "Join https://discord.gg/abc123" });
    assert.equal(branded.invite, "Join https://dawgcord.lol/invite/abc123");
});

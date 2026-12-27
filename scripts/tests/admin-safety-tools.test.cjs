/* SPDX-License-Identifier: AGPL-3.0-only */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const load = (file, imports) => {
    const routes = {};
    const module = { exports: {} };
    const methods = Object.fromEntries(["get", "put", "delete"].map((name) => [name, (path, options, fn) => {
        routes[`${name.toUpperCase()} ${path}`] = fn;
        routes[`${name.toUpperCase()} ${path}:permissions`] = options;
    }]));
    const stubs = {
        express: { Router: () => methods },
        "@spacebar/api/middlewares": { route: (opts) => opts },
        "lambert-server/HTTPError": { HTTPError: class extends Error { constructor(message, status) { super(message); this.status = status; } } },
        ...imports,
    };
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText,
        { module, exports: module.exports, require: (id) => { assert.ok(id in stubs, `Unmocked import ${id}`); return stubs[id]; }, console: { info() {} }, Object });
    return routes;
};
const res = () => ({ statusCode: 0, json(value) { this.data = value; return this; }, sendStatus(code) { this.statusCode = code; return this; } });

test("admin unban requires instance guild-management rights and logs/removes a matching ban", async () => {
    const calls = [];
    const routes = load("src/api/routes/admin/guilds/#guild_id/bans.ts", {
        "@spacebar/database": {
            Guild: { findOneOrFail: async () => ({ id: "123" }) },
            Ban: { findOne: async () => ({ id: "567", user_id: "456", executor_id: "999" }), delete: async (query) => { calls.push(["delete", query]); return { affected: 1 }; } },
            User: { getPublicUser: async () => ({ id: "456", username: "guest" }) },
            AuditLog: { log: async (entry) => calls.push(["audit", entry]) },
        },
        "@spacebar/schemas": { AuditLogEvents: { MEMBER_BAN_REMOVE: 23 } },
        "@spacebar/util": { emitEvent: async (event) => calls.push(["event", event]) },
    });
    const policy = routes["DELETE /:user_id:permissions"];
    assert.equal(policy.right, "MANAGE_GUILDS");
    assert.equal(policy.spacebarOnly, true);
    const response = res();
    await routes["DELETE /:user_id"]({ params: { guild_id: "123", user_id: "456" }, user_id: "999" }, response);
    assert.equal(response.statusCode, 204);
    assert.equal(calls[0][0], "delete");
    assert.equal(calls[1][1].action_type, 23);
    assert.equal(calls[1][1].user_id, "999");
    assert.equal(calls[2][1].event, "GUILD_BAN_REMOVE");
});

test("admin unban rejects invalid users before changing bans", async () => {
    const routes = load("src/api/routes/admin/guilds/#guild_id/bans.ts", {
        "@spacebar/database": { Guild: { findOneOrFail: async () => ({ id: "123" }) }, Ban: { findOne: async () => { throw Error("Should not run"); } } },
        "@spacebar/schemas": { AuditLogEvents: {} }, "@spacebar/util": { emitEvent: async () => {} },
    });
    await assert.rejects(routes["DELETE /:user_id"]({ params: { guild_id: "123", user_id: "a&b" } }, res()), (error) => error.status === 400);
});

test("moderation routes block invalid updates and keep other server rules untouched", async () => {
    let saved;
    const routes = load("src/api/routes/admin/guilds/#guild_id/moderation.ts", {
        "@spacebar/database": {
            Guild: { findOneOrFail: async () => ({ id: "123" }) },
            AutomodRule: {
                findOne: async () => null, count: async () => 0,
                create: (props) => ({ ...props, async save() { saved = this; }, toJSON() { return { ...this }; } }),
            },
            AuditLog: { log: async () => {}, diff: () => [] },
            Channel: { findOne: async () => null },
        },
        "@spacebar/schemas": {
            AuditLogEvents: { AUTO_MODERATION_RULE_CREATE: 140, AUTO_MODERATION_RULE_UPDATE: 141 },
            AutomodKeywordPresetType: { SLURS: 3 },
            AutomodRuleActionType: { BLOCK_MESSAGE: 1, SEND_ALERT_MESSAGE: 2 },
            AutomodRuleEventType: { MESSAGE_SEND: 1 },
            AutomodRuleTriggerType: { KEYWORD_PRESET: 4, SPAM: 3, MENTION_SPAM: 5 },
            ChannelType: { GUILD_TEXT: 0, GUILD_NEWS: 5 },
        },
        "@spacebar/util": { emitEvent: async () => {} },
        "@spacebar/api/util": { validateAutomodRule: async (_guild, payload) => payload },
    });
    assert.equal(routes["PUT /:preset:permissions"].right, "MANAGE_GUILDS");
    const base = { params: { guild_id: "123", preset: "slurs" }, user_id: "999" };
    await assert.rejects(routes["PUT /:preset"]({ ...base, body: { enabled: "true" } }, res()), (error) => error.status === 400);
    assert.equal(saved, undefined);
    const response = res();
    await routes["PUT /:preset"]({ ...base, body: { enabled: true } }, response);
    assert.equal(saved.trigger_type, 4);
    assert.equal(saved.trigger_metadata.presets[0], 3);
    assert.equal(saved.actions[0].type, 1);
    assert.equal(response.data.enabled, true);
});

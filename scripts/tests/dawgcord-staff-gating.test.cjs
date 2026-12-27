/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { loadModule, StubError } = require("./helpers/route-harness.cjs");

const rightsOf = (file) =>
    [...fs.readFileSync(file, "utf8").matchAll(/router\.(get|post|patch|put|delete)\(\s*"([^"]*)",\s*route\(\{[^}]*?right: "(\w+)"/g)].map(([, method, path, right]) => `${method} ${path} ${right}`);

test("ai moderation reads need VIEW_MODERATION, review actions MODERATE_USERS and settings and scans MANAGE_USERS", () => {
    assert.deepEqual(rightsOf("src/api/routes/admin/ai-moderation.ts"), [
        "get / VIEW_MODERATION",
        "post /retry/:job_id MODERATE_USERS",
        "post /scan-recent MANAGE_USERS",
        "get /settings VIEW_MODERATION",
        "put /settings MANAGE_USERS",
        "post /safe-terms MODERATE_USERS",
        "get /stats VIEW_MODERATION",
        "get /guilds VIEW_MODERATION",
        "put /guilds/:guild_id MODERATE_USERS",
        "get /guilds/:guild_id/channels VIEW_MODERATION",
        "post /scan-preview MANAGE_USERS",
        "post /test MODERATE_USERS",
    ]);
});

test("appeals are read with VIEW_MODERATION and decided with MODERATE_USERS", () => {
    assert.deepEqual(rightsOf("src/api/routes/admin/automod/appeals/index.ts"), ["get / VIEW_MODERATION"]);
    assert.deepEqual(rightsOf("src/api/routes/admin/automod/appeals/#appeal_id/index.ts"), ["post / MODERATE_USERS"]);
});

function appealRoute({ canAct }) {
    const handlers = {};
    const resolved = [];
    loadModule("src/api/routes/admin/automod/appeals/#appeal_id/index.ts", {
        express: { Router: () => ({ post: (path, options, handler) => (handlers.post = handler) }) },
        "lambert-server/HTTPError": { HTTPError: StubError },
        "@spacebar/api/middlewares": { route: (options) => options },
        "@spacebar/database": { AutomodAppeal: { findOne: async () => ({ id: "9", user_id: "target", status: "pending" }) } },
        "@spacebar/schemas": {},
        "@spacebar/api/util": {
            assertCanActOnUser: async () => {
                if (!canAct) throw new StubError("You can't act on staff at or above your own role", 403);
            },
            resolveAutomodAppeal: async (appeal, accepted) => resolved.push([appeal.id, accepted]) && true,
        },
    });
    return { handlers, resolved };
}

test("a moderator can't decide the appeal of staff at or above their own role", async () => {
    const blocked = appealRoute({ canAct: false });
    const req = { params: { appeal_id: "9" }, body: { decision: "accept" }, user_id: "moderator" };
    await assert.rejects(blocked.handlers.post(req, { sendStatus() {} }), (error) => error.code === 403);
    assert.deepEqual(blocked.resolved, []);
    const allowed = appealRoute({ canAct: true });
    let status;
    await allowed.handlers.post(req, { sendStatus: (code) => (status = code) });
    assert.equal(status, 204);
    assert.deepEqual(allowed.resolved, [["9", true]]);
});

test("the dashboard only offers appeal decisions, automod reversals and ai retries to moderators", () => {
    const appeals = fs.readFileSync("assets/public/admin/automod-appeals.js", "utf8");
    assert.match(appeals, /a\.status === "pending" \? \(state\.overview\?\.access\?\.moderate \?/);
    assert.match(appeals, /state\.overview\?\.access\?\.moderate\?html`<button class="btn ghost" data-undo=/);
    const admin = fs.readFileSync("assets/public/admin/admin.js", "utf8");
    assert.match(admin, /state\.overview\.access\.moderate \? html`<button class="btn small" type="button" data-ai-retry=/);
    assert.match(admin, /access\.manage_users && access\.guilds\)\) return mount\(target, html`<h3>Scan old messages<\/h3>/);
    assert.doesNotMatch(admin, /Paste server ID/);
});

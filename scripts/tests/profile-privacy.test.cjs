/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadModule, loadRoutes } = require("./helpers/route-harness.cjs");

const plain = (value) => JSON.parse(JSON.stringify(value));

const typeorm = {
    In: (values) => ({ in: values }),
    LessThanOrEqual: (value) => ({ lte: value }),
};
const matches = (row, where) =>
    Object.entries(where).every(([key, want]) => {
        if (want && typeof want === "object" && "in" in want) return want.in.includes(row[key]);
        if (want && typeof want === "object" && "lte" in want) return row[key] <= want.lte;
        return row[key] === want;
    });

function privacy({ friends = [], members = [], guilds = [] }) {
    return loadModule("src/api/util/utility/profilePrivacy.ts", {
        typeorm,
        "@spacebar/schemas": { RelationshipType: { FRIEND: 1 } },
        "@spacebar/database": {
            Relationship: { exists: async ({ where }) => friends.some((row) => matches({ ...row, type: 1 }, where)) },
            Member: { find: async ({ where }) => members.filter((row) => matches(row, where)) },
            Guild: { exists: async ({ where }) => guilds.some((row) => matches(row, where)) },
        },
    });
}

const owner = (level) => ({ id: "1", account_preferences: level === undefined ? {} : { profile_privacy: level } });

test("profile privacy: friends always see everything, small servers count only at 200 members or fewer", async () => {
    const world = {
        friends: [{ from_id: "1", to_id: "2" }],
        members: [
            { id: "3", guild_id: "small" },
            { id: "4", guild_id: "big" },
        ],
        guilds: [
            { id: "small", member_count: 200 },
            { id: "big", member_count: 201 },
        ],
    };
    const p = privacy(world);
    const guilds = ["small", "big"];
    assert.equal(await p.profileLimitedFor("1", owner(2), guilds), false, "your own profile");
    assert.equal(await p.profileLimitedFor("3", owner(undefined), guilds), false, "default: friends and all servers");
    assert.equal(await p.profileLimitedFor("4", owner(0), guilds), false);
    assert.equal(await p.profileLimitedFor("2", owner(2), guilds), false, "a friend under friends only");
    assert.equal(await p.profileLimitedFor("3", owner(2), guilds), true, "a server member under friends only");
    assert.equal(await p.profileLimitedFor("3", owner(1), guilds), false, "shares a 200-member server");
    assert.equal(await p.profileLimitedFor("4", owner(1), guilds), true, "shares only a bigger server");
    assert.equal(await p.profileLimitedFor("5", owner(1), guilds), true, "shares nothing");
    assert.equal(p.profilePrivacy({ account_preferences: { profile_privacy: 7 } }), 0, "unknown values fall back to the default");
});

test("profile privacy route saves 0, 1 or 2 and refuses anything else", async () => {
    let saved;
    const stored = { id: "1", account_preferences: { badge_settings: { hidden_badges: ["x"] } } };
    const util = privacy({});
    class FieldError extends Error {}
    const routes = loadRoutes("src/api/routes/users/@me/profile-privacy.ts", {
        "@spacebar/database": { User: { findOneOrFail: async () => stored, update: async (_, value) => (saved = value) } },
        "@spacebar/util": { FieldErrors: (errors) => new FieldError(JSON.stringify(errors)) },
        "@spacebar/api/util/utility/profilePrivacy": util,
    });
    const res = {
        json(body) {
            this.body = body;
            return this;
        },
    };
    await routes["PATCH /"]({ user_id: "1", body: { level: 2 } }, res);
    assert.deepEqual(plain(res.body), { level: 2 });
    assert.deepEqual(plain(saved.account_preferences), { badge_settings: { hidden_badges: ["x"] }, profile_privacy: 2 });
    await assert.rejects(routes["PATCH /"]({ user_id: "1", body: { level: "2" } }, res), FieldError);
    await routes["GET /"]({ user_id: "1" }, res);
    assert.deepEqual(plain(res.body), { level: 0 });
});

test("a private server profile shows its tag to everyone but the rest only to members", async () => {
    const profile = {
        id: "9",
        name: "Hylozia",
        icon_hash: "abc",
        member_count: 40,
        online_count: 5,
        description: "secret plans",
        traits: [{ label: "Minecraft" }],
        game_application_ids: ["1"],
        game_activity: { 1: {} },
        custom_banner_hash: "banner",
        tag: "HYLO",
        badge: 3,
        badge_hash: "hash",
        visibility: 2,
    };
    const members = new Set(["member"]);
    const routes = loadRoutes("src/api/routes/guilds/#guild_id/profile.ts", {
        "@spacebar/database": {
            AuditLog: {},
            Guild: { findOne: async () => ({ withPresenceCount: async () => ({ toGuildProfile: () => ({ ...profile }) }) }) },
            Member: { exists: async ({ where }) => members.has(where.id) },
        },
        "@spacebar/util": { DiscordApiErrors: {}, handleFile: async () => null },
        "@spacebar/api/util": { applyGuildTag: () => false, syncTagAdopters: async () => undefined },
        "@spacebar/schemas": { AuditLogEvents: {}, GuildVisibilityLevel: { PUBLIC: 1, RESTRICTED: 2 } },
    });
    const res = {
        send(body) {
            this.body = body;
            return this;
        },
    };
    await routes["GET /"]({ user_id: "stranger", params: { guild_id: "9" } }, res);
    assert.equal(res.body.tag, "HYLO");
    assert.equal(res.body.badge_hash, "hash");
    assert.equal(res.body.name, "Hylozia");
    assert.equal(res.body.description, "");
    assert.deepEqual(plain(res.body.traits), []);
    assert.equal(res.body.member_count, 0);
    assert.equal(res.body.custom_banner_hash, null);
    assert.equal(res.body.visibility, 1);
    await routes["GET /"]({ user_id: "member", params: { guild_id: "9" } }, res);
    assert.equal(res.body.description, "secret plans");
    assert.equal(res.body.visibility, 2);
    profile.visibility = 1;
    await routes["GET /"]({ user_id: "stranger", params: { guild_id: "9" } }, res);
    assert.equal(res.body.description, "secret plans");
});

test("badge previews can be asked for as PNG, which iOS can draw", async () => {
    const sent = [];
    const routes = loadRoutes("src/cdn/routes/clan-badges.ts", {
        "@spacebar/database": { Guild: {} },
        "../util": {
            listClanBadges: () => [],
            renderClanBadge: (badge) => (badge === 12 ? "<svg/>" : null),
            sendSvgAsRequested: (res, requested, svg) => sent.push({ requested, svg }),
            setCacheControl: () => undefined,
            setCacheControlNotFound: () => sent.push("missing"),
        },
    });
    const res = { set() {} };
    await routes["GET /preview/:badge"]({ params: { badge: "12.png" }, query: {} }, res);
    await routes["GET /preview/:badge"]({ params: { badge: "12" }, query: {} }, res);
    await routes["GET /preview/:badge"]({ params: { badge: "99.png" }, query: {} }, res);
    assert.deepEqual(sent, [{ requested: "12.png", svg: "<svg/>" }, { requested: "12", svg: "<svg/>" }, "missing"]);
});

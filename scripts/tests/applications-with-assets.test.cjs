/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadRoutes } = require("./helpers/route-harness.cjs");

function setup() {
    const calls = { applications: null, memberships: null };
    const apps = [
        { id: "100", name: "Own app", owner_id: "user-1", assets: [{ id: "asset-1", name: "icon", type: 1 }] },
        { id: "200", name: "Team app", owner_id: "user-2", assets: [] },
    ];
    const Application = {
        find: async (options) => {
            calls.applications = options;
            return options.where.length > 1 ? apps : apps.filter((app) => app.owner_id === "user-1");
        },
    };
    const TeamMember = {
        find: async (options) => {
            calls.memberships = options;
            return [{ team_id: "team-1" }];
        },
    };
    const handlers = loadRoutes(
        "src/api/routes/applications-with-assets.ts",
        {
            typeorm: { In: (values) => ({ __in: values }) },
            "@spacebar/database": { Application, TeamMember },
            "@spacebar/schemas": { TeamMemberState: { ACCEPTED: 2 } },
            "@spacebar/api/util/handlers/Application": {
                toOwnedApplication: (app) => ({ id: app.id, name: app.name, owner_id: app.owner_id }),
            },
        },
    );
    return { calls, handlers, apps };
}

test("applications-with-assets returns the owned applications and asset map", async () => {
    const t = setup();
    const response = { body: null, json(body) { this.body = body; return this; } };
    await t.handlers["GET /"]({ user_id: "user-1", query: {} }, response);
    assert.deepEqual(response.body.applications, [
        { id: "100", name: "Own app", owner_id: "user-1" },
    ]);
    assert.equal(JSON.stringify(response.body.assets), JSON.stringify({
        100: [{ id: "asset-1", name: "icon", type: 1 }],
    }));
    assert.equal(t.calls.memberships, null);
    assert.equal(JSON.stringify(t.calls.applications.where), JSON.stringify([{ owner_id: "user-1" }]));
});

test("with_team_applications=true includes only teams with accepted membership", async () => {
    const t = setup();
    const response = { body: null, json(body) { this.body = body; return this; } };
    await t.handlers["GET /"]({ user_id: "user-1", query: { with_team_applications: "true" } }, response);
    assert.equal(JSON.stringify(t.calls.memberships.where), JSON.stringify({ user_id: "user-1", membership_state: 2 }));
    assert.equal(JSON.stringify(t.calls.applications.where), JSON.stringify([
        { owner_id: "user-1" },
        { team: { id: { __in: ["team-1"] } } },
    ]));
    assert.equal(response.body.applications.length, 2);
});

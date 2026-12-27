/* SPDX-License-Identifier: AGPL-3.0-only */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
class HTTPError extends Error {
    constructor(message, code) {
        super(message);
        this.code = code;
    }
}

function harness({ changed = false, allowed = true, failEvent = false } = {}) {
    const routes = {},
        calls = [];
    const report = { id: "1", type: "ai_message", message_id: "2", channel_id: "3", status: "open", elements: { ai_revision: "old" } };
    const imports = {
        express: {
            Router: () =>
                Object.fromEntries(
                    ["get", "patch"].map((method) => [
                        method,
                        (path, options, fn) => {
                            routes[method] = fn;
                            routes[`${method}Options`] = options;
                        },
                    ]),
                ),
        },
        "lambert-server/HTTPError": { HTTPError },
        "@spacebar/api/middlewares": { route: (options) => options },
        "@spacebar/database": {
            Attachment: "Attachment",
            Message: "Message",
            Channel: "Channel",
            Report: "Report",
            getDatabase: () => ({
                transaction: async (fn) => {
                    const before = structuredClone(report);
                    try {
                        return await fn({
                            findOneOrFail: async () => report,
                            findOne: async (type) => (type === "Message" ? { id: "2" } : { id: "3", guild_id: "4" }),
                            find: async () => [],
                            delete: async (type, where) => calls.push(["delete", type, where]),
                            save: async (value) => {
                                calls.push(["commit", value.status]);
                                return value;
                            },
                        });
                    } catch (error) {
                        Object.assign(report, before);
                        throw error;
                    }
                },
            }),
        },
        "@spacebar/util": {
            emitEvent: async () => {
                calls.push(["notification"]);
                if (failEvent) throw Error("Event outage");
            },
        },
        "@spacebar/api/util": { describeReports: async (reports) => reports, assertCanActOnUser: async () => ({}) },
        "../../../../util/utility/aiModeration": { moderationRevision: () => (changed ? "new" : "old") },
    };
    const module = { exports: {} };
    vm.runInNewContext(
        ts.transpileModule(fs.readFileSync("src/api/routes/admin/reports/#report_id/index.ts", "utf8"), {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        }).outputText,
        {
            module,
            exports: module.exports,
            Date,
            console: { info() {}, error() {} },
            require: (name) => imports[name] ?? {},
        },
    );
    const req = { params: { report_id: "1" }, rights: { has: () => allowed }, user_id: "admin", body: { status: "resolved", delete_message: true }, headers: {} };
    const res = {
        json(value) {
            this.value = value;
        },
    };
    return { routes, calls, report, req, res };
}

test("AI review needs message removal rights and refuses stale content before deleting or resolving", async () => {
    for (const opts of [{ allowed: false }, { changed: true }]) {
        const h = harness(opts);
        assert.equal(h.routes.patchOptions.right, "MODERATE_USERS");
        await assert.rejects(h.routes.patch(h.req, h.res), (error) => error.code === (opts.changed ? 409 : 403));
        assert.equal(h.calls.length, 0);
        assert.equal(h.report.status, "open");
    }
});

test("confirmed removal records the reviewer and commits even when gateway notification fails", async () => {
    const h = harness({ failEvent: true });
    await h.routes.patch(h.req, h.res);
    assert.equal(h.calls[0][0], "delete");
    assert.equal(h.calls[1][0], "commit");
    assert.equal(h.calls[2][0], "notification");
    assert.equal(h.res.value.status, "resolved");
    assert.equal(h.res.value.resolved_by, "admin");
});

test("dismissal keeps the message and records the review decision", async () => {
    const h = harness();
    h.req.body = { status: "dismissed", resolution_note: "Educational context" };
    await h.routes.patch(h.req, h.res);
    assert.equal(h.calls.length, 1);
    assert.equal(h.calls[0][0], "commit");
    assert.equal(h.res.value.status, "dismissed");
    assert.equal(h.res.value.resolution_note, "Educational context");
});

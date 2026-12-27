/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const dist = path.join(__dirname, "..", "..", "dist");

test("logged request bodies never contain passwords, tokens or codes", () => {
    const { redactedBody } = require(path.join(dist, "api/middlewares/ErrorHandler.js"));
    const logged = redactedBody({
        login: "a@b.c",
        password: "hunter2",
        nested: { new_password: "x", token: "t", ticket: "k", code: "123456" },
        list: [{ secret: "s" }],
        content: "hi",
    });
    assert.deepEqual(logged, {
        login: "a@b.c",
        password: "[redacted]",
        nested: { new_password: "[redacted]", token: "[redacted]", ticket: "[redacted]", code: "[redacted]" },
        list: [{ secret: "[redacted]" }],
        content: "hi",
    });
    assert.equal(JSON.stringify(logged).includes("hunter2"), false);
});

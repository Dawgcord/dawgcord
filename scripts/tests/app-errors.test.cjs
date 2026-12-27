/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadModule, loadRoutes } = require("./helpers/route-harness.cjs");

class HTTPError extends Error {
    constructor(message, code) {
        super(message);
        this.code = code;
    }
}

function setup() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "apperrors-"));
    const proc = { ...process, env: { ...process.env, APP_ERRORS_DIR: dir } };
    const util = loadModule("src/api/util/utility/appErrors.ts", { "@spacebar/util": { ASSETS_FOLDER: dir } }, { process: proc, Promise, Date, Buffer, Math });
    const stubs = { "@spacebar/api/util": util, "lambert-server/HTTPError": { HTTPError } };
    const report = loadRoutes("src/api/routes/app-errors.ts", stubs, { Date, Map });
    const admin = loadRoutes("src/api/routes/admin/app-errors/index.ts", stubs);
    const call = async (handler, req) => {
        const res = {
            code: 200,
            body: null,
            status(c) {
                this.code = c;
                return this;
            },
            json(b) {
                this.body = b;
                return this;
            },
            sendStatus(c) {
                this.code = c;
                return this;
            },
        };
        await handler({ query: {}, params: {}, ip: "1.2.3.4", ...req }, res);
        return res;
    };
    return { dir, util, report: report["POST /"], list: admin["GET /"], one: admin["GET /:platform/:id"], del: admin["DELETE /:platform/:id"], call };
}

const crash = {
    platform: "android",
    level: "crash",
    message: "java.lang.IllegalArgumentException: needs >= 2 number of colors",
    details: "at Theme.kt:226",
    app_version: "Dawgcord 3.0.0",
    device: "samsung SM-A127F",
    os: "Android 13",
};

test("an app's crash is written to apperrors/<platform>/ as text and listed for the admin panel", async () => {
    const t = setup();
    const posted = await t.call(t.report, { body: crash, user_id: "123" });
    assert.equal(posted.code, 201);
    const files = fs.readdirSync(path.join(t.dir, "android"));
    assert.equal(files.length, 1);
    const text = fs.readFileSync(path.join(t.dir, "android", files[0]), "utf8");
    assert.match(text, /^Level: crash\nPlatform: android\nApp: Dawgcord 3\.0\.0\nDevice: samsung SM-A127F\nOS: Android 13\nUser: 123\n/);
    assert.match(text, /\n\nat Theme\.kt:226\n$/);
    const listed = await t.call(t.list, {});
    assert.equal(listed.body.total, 1);
    assert.deepEqual(
        { level: listed.body.errors[0].level, message: listed.body.errors[0].message, user: listed.body.errors[0].user_id },
        { level: "crash", message: crash.message, user: "123" },
    );
    const one = await t.call(t.one, { params: { platform: "android", id: posted.body.id } });
    assert.equal(one.body.text, text);
    assert.equal((await t.call(t.del, { params: { platform: "android", id: posted.body.id } })).code, 204);
    assert.equal(fs.readdirSync(path.join(t.dir, "android")).length, 0);
});

test("filters, bad input and file names that try to leave the folder are refused", async () => {
    const t = setup();
    await t.call(t.report, { body: crash });
    await t.call(t.report, { body: { ...crash, platform: "ios", level: "warning", message: "dispatch failed" } });
    assert.equal((await t.call(t.list, { query: { level: "warning" } })).body.errors[0].platform, "ios");
    assert.equal((await t.call(t.list, { query: { platform: "android" } })).body.total, 1);
    await assert.rejects(t.call(t.report, { body: { ...crash, platform: "symbian" } }), /platform/);
    await assert.rejects(t.call(t.report, { body: { ...crash, level: "fatal" } }), /level/);
    await assert.rejects(t.call(t.one, { params: { platform: "android", id: "../../etc/passwd" } }), /not found/);
    await assert.rejects(t.call(t.one, { params: { platform: "..", id: "x" } }), /Unknown platform/);
});

test("one address can't flood the folder", async () => {
    const t = setup();
    let limited = 0;
    for (let i = 0; i < 35; i++) if ((await t.call(t.report, { body: crash, ip: "9.9.9.9" })).code === 429) limited++;
    assert.equal(limited, 5);
});

test("desktop reports from every desktop OS land in apperrors/desktop/ with the OS kept", async () => {
    const t = setup();
    fs.mkdirSync(path.join(t.dir, "windows"), { recursive: true });
    fs.writeFileSync(path.join(t.dir, "windows", "1700000000000-error-0a0b0c0d.txt"), "Level: error\nPlatform: windows\nMessage: old report\n\nold\n");
    await t.call(t.report, { body: { ...crash, platform: "windows", os: "", device: "x64" } });
    await t.call(t.report, { body: { ...crash, platform: "desktop", os: "macOS 15.1" } });
    assert.deepEqual(fs.readdirSync(t.dir).sort(), ["desktop"]);
    const files = fs.readdirSync(path.join(t.dir, "desktop")).sort();
    assert.equal(files.length, 3);
    const texts = files.map((name) => fs.readFileSync(path.join(t.dir, "desktop", name), "utf8"));
    assert.ok(texts.some((text) => /\nOS: windows\n/.test(text)));
    assert.ok(texts.some((text) => /\nOS: macOS 15\.1\n/.test(text)));
    assert.equal((await t.call(t.list, { query: { platform: "desktop" } })).body.total, 3);
});

test("tokens, passwords, emails and public addresses are taken out before a report is stored", async () => {
    const t = setup();
    const token = ["MTIzNDU2Nzg5MDEyMzQ1Njc4", "GabcDe", "abcdefghijklmnopqrstuvwxyz012345"].join(".");
    const posted = await t.call(t.report, {
        body: {
            ...crash,
            platform: "web",
            message: `Login failed for jane.doe@example.com with Authorization: Bearer abcdefghijklmnop`,
            details: [
                `token=${token}`,
                `{"password":"hunter2","note":"keep"}`,
                "GET https://dawgcord.lol/reset?token=secretvalue&x=1",
                "peer 93.184.216.34:3478 local 192.168.1.20 Chrome/130.0.6723.58",
                "jwt eyJhbGciOiJFUzUxMiJ9.eyJ1aWQiOiIxMjMifQ.c2lnbmF0dXJlc2lnbmF0dXJl",
            ].join("\n"),
        },
    });
    const text = fs.readFileSync(path.join(t.dir, "web", `${posted.body.id}.txt`), "utf8");
    for (const secret of ["jane.doe@example.com", "abcdefghijklmnop", token, "hunter2", "secretvalue", "93.184.216.34", "eyJhbGciOiJFUzUxMiJ9"]) assert.ok(!text.includes(secret), secret);
    assert.match(text, /\[email\]/);
    assert.match(text, /"note":"keep"/);
    assert.match(text, /192\.168\.1\.20/);
    assert.match(text, /Chrome\/130\.0\.6723\.58/);
    assert.match(text, /x=1/);
});

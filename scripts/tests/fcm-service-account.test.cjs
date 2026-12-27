/* SPDX-License-Identifier: AGPL-3.0-only */
const assert = require("node:assert/strict");
const test = require("node:test");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function load(env = {}) {
    const module = { exports: {} };
    const source = ts.transpileModule(fs.readFileSync("src/api/util/utility/fcmPush.ts", "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    vm.runInNewContext(source, {
        module,
        exports: module.exports,
        Buffer,
        URLSearchParams,
        AbortSignal,
        process: { env },
        console: { log() {}, error() {}, warn() {} },
        require(name) {
            if (name === "@spacebar/util") return { Config: { get: () => ({ externalRequests: { thirdParty: true } }) } };
            return require(name);
        },
    });
    return module.exports;
}

const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const account = {
    type: "service_account",
    project_id: "dawgcord-test",
    private_key_id: "abc",
    private_key: pem,
    client_email: "firebase-adminsdk@dawgcord-test.iam.gserviceaccount.com",
    token_uri: "https://oauth2.googleapis.com/token",
};
const pretty = JSON.stringify(account, null, 2);
const line = JSON.stringify(account);

test("service accounts are accepted however they were pasted into .env", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fcm-")), "sa.json");
    fs.writeFileSync(file, pretty);
    const { parseServiceAccount } = load();
    const cases = {
        pretty,
        line,
        singleQuoted: `'${line}'`,
        doubleQuotedEscaped: `"${line.replace(/"/g, '\\"')}"`,
        base64: Buffer.from(pretty).toString("base64"),
        base64url: Buffer.from(pretty).toString("base64url"),
        base64Wrapped: Buffer.from(pretty).toString("base64").replace(/(.{76})/g, "$1\n"),
        path: file,
        realNewlinesInKey: pretty.replace(/\\n/g, "\n"),
        doubleEscapedNewlines: line.replace(/\\n/g, "\\\\n"),
        bom: `﻿${line}`,
    };
    for (const [name, raw] of Object.entries(cases)) {
        const parsed = parseServiceAccount(raw);
        assert.equal(parsed.project_id, "dawgcord-test", name);
        assert.equal(parsed.private_key, pem, name);
    }
});

test("unusable values are rejected with a reason that names no secret", () => {
    const { parseServiceAccount } = load();
    assert.throws(() => parseServiceAccount("{"), /project_id/);
    assert.throws(() => parseServiceAccount("hello world"), /service account JSON/);
    assert.throws(() => parseServiceAccount("/missing/sa.json"), /does not exist/);
    assert.throws(() => parseServiceAccount(JSON.stringify({ ...account, private_key: "nope" })), /PEM/);
});

test("the client config explains why push is off", () => {
    let { fcmClientConfig } = load({ FCM_SERVICE_ACCOUNT: "garbage!", FCM_ANDROID_APP_ID: "1:2:android:3", FCM_API_KEY: "k" });
    let config = fcmClientConfig();
    assert.equal(config.enabled, false);
    assert.match(config.problem, /could not be read/);
    assert.doesNotMatch(config.problem, /garbage/);

    ({ fcmClientConfig } = load({ FCM_SERVICE_ACCOUNT: line, FCM_ANDROID_APP_ID: "1:31154304814:android:abc", FCM_API_KEY: "key" }));
    config = fcmClientConfig();
    assert.equal(config.enabled, true);
    assert.equal(config.problem, null);
    assert.equal(config.sender_id, "31154304814");
    assert.equal(config.project_id, "dawgcord-test");

    ({ fcmClientConfig } = load({ FCM_SERVICE_ACCOUNT: line }));
    assert.match(fcmClientConfig().problem, /FCM_ANDROID_APP_ID/);
});

/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

function load({ mfa, email, mailer = true, recentMfa = false, totp = "123456", backup = "abcd-efgh" }) {
    const calls = { requireMfa: 0 };
    const owner = { id: "owner-1", email: email ? "owner@example.com" : null, mfa_enabled: mfa, totp_secret: "SECRET" };
    const imports = {
        "node:crypto": crypto,
        express: {},
        "@spacebar/database": { User: { findOne: async ({ where }) => (where.id === owner.id ? owner : null) } },
        "@spacebar/util": {
            Config: { get: () => ({ security: { requestSignature: "test-signature" } }) },
            Email: { transporter: mailer ? {} : null },
            FieldErrors: (fields) => Object.assign(new Error("Invalid Form Body"), { status: 400, code: 50035, errors: fields }),
        },
        "./mfa": {
            verifyTotp: (secret, code) => secret === "SECRET" && code === totp,
            consumeBackupCode: async (_, code) => code === backup,
            requireMfa: async () => {
                calls.requireMfa++;
                if (!recentMfa) throw Object.assign(new Error("Two factor is required for this operation"), { status: 401, code: 60003 });
            },
        },
    };
    const module = { exports: {} };
    const source = fs.readFileSync("src/api/util/utility/guildTransferCode.ts", "utf8");
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, {
        module,
        exports: module.exports,
        Buffer,
        Date,
        require: (name) => imports[name],
    });
    const lib = module.exports;
    const verify = (code) => lib.verifyOwnershipTransfer({ user_id: owner.id, headers: {} }, "guild-1", code);
    return { verify, emailed: lib.currentGuildTransferCode("guild-1", owner.id), calls };
}

test("an authenticator or backup code alone transfers for an account with two-factor", async () => {
    const t = load({ mfa: true, email: true });
    await t.verify("123456");
    await t.verify("abcd-efgh");
    assert.equal(t.calls.requireMfa, 0);
});

test("two-factor accounts that can't get an email go through the two-factor prompt instead of failing", async () => {
    const t = load({ mfa: true, email: false });
    await assert.rejects(t.verify("000000"), { code: 60003 });
    const done = load({ mfa: true, email: false, recentMfa: true });
    await done.verify("000000");
    assert.equal(done.calls.requireMfa, 1);
});

test("with email, the emailed code is checked and two-factor accounts are then asked for their second factor", async () => {
    const t = load({ mfa: true, email: true });
    await assert.rejects(t.verify("999999"), { code: 50035 });
    await assert.rejects(t.verify(t.emailed), { code: 60003 });
    await load({ mfa: true, email: true, recentMfa: true }).verify(t.emailed);
});

test("accounts without two-factor keep the email code, or any code when no email can be sent", async () => {
    const t = load({ mfa: false, email: true });
    await t.verify(t.emailed);
    await assert.rejects(t.verify("999999"), { code: 50035 });
    assert.equal(t.calls.requireMfa, 0);
    await load({ mfa: false, email: true, mailer: false }).verify("111111");
});

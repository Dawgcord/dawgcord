/* SPDX-License-Identifier: AGPL-3.0-only */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { test, mock, after } from "node:test";
import { Config } from "@spacebar/util";

const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
process.env.APNS_KEY = Buffer.from(pem).toString("base64");
process.env.APNS_KEY_ID = "ABC123DEFG";
process.env.APNS_TEAM_ID = "TEAM123456";
process.env.APNS_TOPIC = "lol.dawgcord.ios";

after(() => mock.restoreAll());

test("reads the .p8 key pasted in several ways and refuses other keys", async () => {
    const { parseApnsKey } = await import("./apnsPush.js");
    assert.equal(parseApnsKey(pem).asymmetricKeyType, "ec");
    assert.equal(parseApnsKey(pem.replace(/\n/g, "\\n")).asymmetricKeyType, "ec");
    assert.equal(parseApnsKey(`"${Buffer.from(pem).toString("base64")}"`).asymmetricKeyType, "ec");
    const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    assert.throws(() => parseApnsKey(rsa), /P-256/);
    assert.throws(() => parseApnsKey("not a key"), /\.p8/);
});

test("signs an ES256 provider token, sends an alert to the right host and topic and drops dead tokens", async () => {
    mock.method(Config, "get", () => ({ externalRequests: { thirdParty: true } }));
    const { apnsEnabled, apnsProblem, apnsTransport, sendApns } = await import("./apnsPush.js");
    assert.equal(apnsEnabled(), true);
    assert.equal(apnsProblem(), null);

    const sent: { host: string; path: string; headers: Record<string, string>; body: string }[] = [];
    apnsTransport.send = async (host, path, headers, body) => {
        sent.push({ host, path, headers, body });
        if (path.includes("dead")) return { status: 410, reason: "Unregistered" };
        return { status: 200 };
    };
    const token = "a".repeat(64);
    const result = await sendApns(token, { title: "Nora", body: "hi", thread: "123", data: { kind: "message", channel_id: "123", guild_id: null } });
    assert.deepEqual(result, { status: 200, gone: false, reason: undefined });
    assert.equal(sent[0].host, "api.push.apple.com");
    assert.equal(sent[0].path, `/3/device/${token}`);
    assert.equal(sent[0].headers["apns-topic"], "lol.dawgcord.ios");
    assert.equal(sent[0].headers["apns-push-type"], "alert");
    const [header, claims, signature] = sent[0].headers.authorization.replace("bearer ", "").split(".");
    assert.deepEqual(JSON.parse(Buffer.from(header, "base64url").toString()), { alg: "ES256", kid: "ABC123DEFG" });
    assert.equal(JSON.parse(Buffer.from(claims, "base64url").toString()).iss, "TEAM123456");
    assert.ok(crypto.verify("SHA256", Buffer.from(`${header}.${claims}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")));
    const payload = JSON.parse(sent[0].body);
    assert.deepEqual(payload.aps.alert, { title: "Nora", body: "hi" });
    assert.equal(payload.aps["thread-id"], "123");
    assert.equal(payload.channel_id, "123");
    assert.equal("guild_id" in payload, false);

    await sendApns(token, { title: "x", body: "y" }, true, "lol.dawgcord.ios.TEAM123456");
    assert.equal(sent[1].host, "api.sandbox.push.apple.com");
    assert.equal(sent[1].headers["apns-topic"], "lol.dawgcord.ios.TEAM123456");
    assert.equal(sent[1].headers.authorization, sent[0].headers.authorization, "the provider token is reused");

    const count = sent.length;
    const malformed = await sendApns("z".repeat(64), { title: "x", body: "y" });
    assert.deepEqual([malformed.status, malformed.gone, sent.length], [400, true, count], "a token that isn't hex is dropped without asking Apple");
    assert.equal((await sendApns("dead".repeat(16), { title: "x", body: "y" })).gone, true, "Unregistered tokens are dropped");
});

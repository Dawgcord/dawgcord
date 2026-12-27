import assert from "node:assert/strict";
import crypto from "node:crypto";
import { test, mock, after } from "node:test";
import { Config } from "@spacebar/util";

const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.FCM_SERVICE_ACCOUNT = Buffer.from(
    JSON.stringify({ project_id: "dawgcord-test", client_email: "push@dawgcord-test.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) }),
).toString("base64");
process.env.FCM_ANDROID_APP_ID = "1:123456789012:android:abcdef";
process.env.FCM_API_KEY = "AIzaTest";

const nativeFetch = globalThis.fetch;
after(() => {
    globalThis.fetch = nativeFetch;
    mock.restoreAll();
});

test("signs a service account token, sends a high priority data message and drops unregistered devices", async () => {
    mock.method(Config, "get", () => ({ externalRequests: { thirdParty: true } }));
    const { fcmClientConfig, sendFcm } = await import("./fcmPush.js");
    assert.deepEqual(fcmClientConfig(), {
        enabled: true,
        project_id: "dawgcord-test",
        application_id: "1:123456789012:android:abcdef",
        api_key: "AIzaTest",
        sender_id: "123456789012",
        problem: null,
    });

    const requests: { url: string; body: string; auth?: string }[] = [];
    globalThis.fetch = (async (url: string, init: { body: URLSearchParams | string; headers: Record<string, string> }) => {
        requests.push({ url, body: String(init.body), auth: init.headers.Authorization });
        if (url.includes("oauth2")) return new Response(JSON.stringify({ access_token: "ya29.test", expires_in: 3600 }), { status: 200 });
        if (String(init.body).includes("gone-token"))
            return new Response(JSON.stringify({ error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } }), { status: 404 });
        return new Response(JSON.stringify({ name: "projects/dawgcord-test/messages/1" }), { status: 200 });
    }) as typeof fetch;

    assert.deepEqual(await sendFcm("device-token", { kind: "message", title: "Hi", mentioned: true, empty: null }, "123"), { status: 200, gone: false });
    const assertion = new URLSearchParams(requests[0].body).get("assertion")!;
    const [header, claims, signature] = assertion.split(".");
    assert.ok(crypto.verify("RSA-SHA256", Buffer.from(`${header}.${claims}`), publicKey, Buffer.from(signature, "base64url")));
    assert.equal(JSON.parse(Buffer.from(claims, "base64url").toString()).scope, "https://www.googleapis.com/auth/firebase.messaging");
    const sent = JSON.parse(requests[1].body);
    assert.equal(requests[1].url, "https://fcm.googleapis.com/v1/projects/dawgcord-test/messages:send");
    assert.equal(requests[1].auth, "Bearer ya29.test");
    assert.deepEqual(sent.message.data, { kind: "message", title: "Hi", mentioned: "true" });
    assert.equal(sent.message.android.priority, "high");
    assert.equal(sent.message.android.collapse_key, "123");

    assert.equal((await sendFcm("gone-token", { kind: "message" })).gone, true);
    assert.equal(requests.filter((x) => x.url.includes("oauth2")).length, 1, "the access token is cached");
});

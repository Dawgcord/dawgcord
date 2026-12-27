/* SPDX-License-Identifier: AGPL-3.0-only */
import crypto from "node:crypto";
import fs from "node:fs";
import http2 from "node:http2";
import { Config } from "@spacebar/util";

export interface ApnsMessage {
    title: string;
    body: string;
    thread?: string;
    collapseId?: string;
    category?: string;
    data?: Record<string, string | number | boolean | null | undefined>;
}

export interface ApnsResponse {
    status: number;
    reason?: string;
}

type ApnsSend = (host: string, path: string, headers: Record<string, string>, body: string) => Promise<ApnsResponse>;

const DEFAULT_KEY_FILE = "/app/secrets/apns-key.p8";
const JWT_LIFETIME_MS = 50 * 60 * 1000;
let cachedKey: crypto.KeyObject | null | undefined;
let keyProblem: string | null = null;
let cachedJwt: { token: string; issued: number } | null = null;
const sessions = new Map<string, http2.ClientHttp2Session>();

export function parseApnsKey(raw: string): crypto.KeyObject {
    let text = raw.trim().replace(/^﻿/, "");
    if (text.length >= 2 && (text[0] === "'" || text[0] === '"') && text[text.length - 1] === text[0]) text = text.slice(1, -1).trim();
    if (!text.includes("-----BEGIN") && /\.p8$/i.test(text)) {
        if (!fs.existsSync(text)) throw new Error(`the file ${text} does not exist inside the container (mount it and use APNS_KEY_FILE)`);
        text = fs.readFileSync(text, "utf8").trim();
    }
    if (!text.includes("-----BEGIN") && /^[A-Za-z0-9+/=_\s-]+$/.test(text)) {
        const decoded = Buffer.from(text.replace(/\s+/g, ""), "base64").toString("utf8").trim();
        if (decoded.includes("-----BEGIN")) text = decoded;
    }
    if (!text.includes("\n") && text.includes("\\n")) text = text.replace(/\\n/g, "\n");
    if (!text.includes("PRIVATE KEY")) throw new Error("expected the .p8 key from Apple (it starts with -----BEGIN PRIVATE KEY-----), base64 encoded, or a path to the file");
    const key = crypto.createPrivateKey(text);
    if (key.asymmetricKeyType !== "ec") throw new Error("the key is not an Apple push key (P-256 elliptic curve)");
    return key;
}

function readKey(): crypto.KeyObject | null {
    if (cachedKey !== undefined) return cachedKey;
    const file = process.env.APNS_KEY_FILE?.trim() || (fs.existsSync(DEFAULT_KEY_FILE) ? DEFAULT_KEY_FILE : undefined);
    const inline = process.env.APNS_KEY?.trim();
    if (!inline && !file) {
        keyProblem = "no push key: put the .p8 key from Apple in secrets/apns-key.p8 or set APNS_KEY";
        return (cachedKey = null);
    }
    try {
        cachedKey = parseApnsKey(inline || file!);
        keyProblem = null;
        console.log(`[APNs] push to the iOS app is on, team ${process.env.APNS_TEAM_ID?.trim() || "(not set)"}`);
    } catch (e) {
        keyProblem = `the push key could not be read: ${(e as Error).message}`;
        console.error(`[APNs] ${keyProblem}; push to the iOS app stays off`);
        cachedKey = null;
    }
    return cachedKey;
}

export function apnsProblem(): string | null {
    if (!readKey()) return keyProblem ?? "the push key is missing";
    if (!process.env.APNS_KEY_ID?.trim()) return "APNS_KEY_ID is not set";
    if (!process.env.APNS_TEAM_ID?.trim()) return "APNS_TEAM_ID is not set";
    if (!Config.get().externalRequests.thirdParty) return "requests to third parties are turned off in the instance config (externalRequests.thirdParty)";
    return null;
}

export function apnsEnabled() {
    return !!readKey() && !!process.env.APNS_KEY_ID?.trim() && !!process.env.APNS_TEAM_ID?.trim();
}

export function apnsHost(sandbox: boolean) {
    return sandbox ? "api.sandbox.push.apple.com" : "api.push.apple.com";
}

export function apnsJwt(now = Date.now()) {
    if (cachedJwt && now - cachedJwt.issued < JWT_LIFETIME_MS) return cachedJwt.token;
    const key = readKey();
    if (!key) throw new Error("APNs is not configured");
    const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: process.env.APNS_KEY_ID!.trim() })).toString("base64url");
    const claims = Buffer.from(JSON.stringify({ iss: process.env.APNS_TEAM_ID!.trim(), iat: Math.floor(now / 1000) })).toString("base64url");
    const signature = crypto.sign("SHA256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
    cachedJwt = { token: `${header}.${claims}.${signature}`, issued: now };
    return cachedJwt.token;
}

function session(host: string) {
    const existing = sessions.get(host);
    if (existing && !existing.closed && !existing.destroyed) return existing;
    const client = http2.connect(`https://${host}`);
    client.on("error", () => sessions.delete(host));
    client.on("close", () => sessions.delete(host));
    client.setTimeout(10 * 60 * 1000, () => client.close());
    sessions.set(host, client);
    return client;
}

const http2Send: ApnsSend = (host, path, headers, body) =>
    new Promise((resolve, reject) => {
        const req = session(host).request({ ":method": "POST", ":path": path, ...headers });
        let status = 0;
        let text = "";
        req.setEncoding("utf8");
        req.setTimeout(10_000, () => req.close(http2.constants.NGHTTP2_CANCEL));
        req.on("response", (h) => (status = Number(h[":status"] ?? 0)));
        req.on("data", (chunk: string) => (text += chunk));
        req.on("end", () => {
            let reason: string | undefined;
            try {
                reason = text ? (JSON.parse(text) as { reason?: string }).reason : undefined;
            } catch {
                reason = undefined;
            }
            resolve({ status, reason });
        });
        req.on("error", reject);
        req.end(body);
    });

export const apnsTransport: { send: ApnsSend } = { send: http2Send };

export function apnsPayload(message: ApnsMessage) {
    const data = Object.fromEntries(Object.entries(message.data ?? {}).flatMap(([key, value]) => (value === null || value === undefined ? [] : [[key, value]])));
    return {
        aps: {
            alert: { title: message.title, body: message.body },
            sound: "default",
            "mutable-content": 1,
            ...(message.thread ? { "thread-id": message.thread } : {}),
            ...(message.category ? { category: message.category } : {}),
        },
        ...data,
    };
}

export async function sendApns(token: string, message: ApnsMessage, sandbox = false, topic?: string) {
    if (!Config.get().externalRequests.thirdParty || !apnsEnabled()) return { status: 503, gone: false, skipped: true };
    if (!/^[0-9a-f]{64,200}$/i.test(token)) return { status: 400, gone: true };
    const appTopic = topic?.trim() || process.env.APNS_TOPIC?.trim();
    if (!appTopic) return { status: 400, gone: false, reason: "MissingTopic" };
    const headers: Record<string, string> = {
        authorization: `bearer ${apnsJwt()}`,
        "apns-topic": appTopic,
        "apns-push-type": "alert",
        "apns-priority": "10",
        "apns-expiration": String(Math.floor(Date.now() / 1000) + 86400),
        "content-type": "application/json",
    };
    if (message.collapseId) headers["apns-collapse-id"] = message.collapseId.slice(0, 64);
    const res = await apnsTransport.send(apnsHost(sandbox), `/3/device/${token}`, headers, JSON.stringify(apnsPayload(message)));
    if (res.status === 403 && res.reason === "ExpiredProviderToken") cachedJwt = null;
    const gone = res.status === 410 || (res.status === 400 && (res.reason === "BadDeviceToken" || res.reason === "DeviceTokenNotForTopic"));
    if (!gone && (res.status < 200 || res.status >= 300)) console.warn(`[APNs] delivery failed with ${res.status} ${res.reason ?? ""}`);
    return { status: res.status, gone, reason: res.reason };
}

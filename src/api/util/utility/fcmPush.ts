import crypto from "node:crypto";
import fs from "node:fs";
import { Config } from "@spacebar/util";

interface ServiceAccount {
    project_id: string;
    client_email: string;
    private_key: string;
    token_uri?: string;
}

export interface FcmClientConfig {
    enabled: boolean;
    project_id: string | null;
    application_id: string | null;
    api_key: string | null;
    sender_id: string | null;
    /** Why push is off (or will not deliver), for the app's settings screen. */
    problem: string | null;
}

const TOKEN_URL = "https://oauth2.googleapis.com/token";
/** Where docker-compose mounts secrets/ (see docs/self-hosting/deploy.md). */
const DEFAULT_ACCOUNT_FILE = "/app/secrets/fcm-service-account.json";
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
let cachedAccount: ServiceAccount | null | undefined;
let accountProblem: string | null = null;
let cachedToken: { token: string; expires: number } | null = null;
let pendingToken: Promise<string> | null = null;

/** Reads one JSON string field even when the JSON itself is broken (real line breaks pasted into private_key). */
function looseField(text: string, key: string) {
    const match = text.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\[\\s\\S])*)"`));
    if (!match) return undefined;
    try {
        return JSON.parse(`"${match[1].replace(/\r?\n/g, "\\n")}"`) as string;
    } catch {
        return match[1];
    }
}

/**
 * Accepts the service account the ways people paste it into .env: the JSON as is (one line or several), wrapped in
 * quotes, with escaped quotes, base64 or base64url encoded, or a path to the downloaded file.
 */
export function parseServiceAccount(raw: string): ServiceAccount {
    let text = raw.trim().replace(/^\uFEFF/, "");
    if (text.length >= 2 && (text[0] === "'" || text[0] === '"') && text[text.length - 1] === text[0]) {
        text = text.slice(1, -1).trim();
        if (text.startsWith('{\\"') || text.includes('\\"type\\"')) text = text.replace(/\\"/g, '"');
    }
    if (!text.startsWith("{") && /\.json$/i.test(text)) {
        if (!fs.existsSync(text)) throw new Error(`the file ${text} does not exist inside the container (mount it and use FCM_SERVICE_ACCOUNT_FILE)`);
        text = fs.readFileSync(text, "utf8").trim();
    }
    if (!text.startsWith("{") && /^[A-Za-z0-9+/=_\s-]+$/.test(text)) {
        const compact = text.replace(/\s+/g, "");
        const decoded = Buffer.from(compact, /[-_]/.test(compact) ? "base64url" : "base64").toString("utf8").trim();
        if (decoded.startsWith("{")) text = decoded;
    }
    if (!text.startsWith("{")) throw new Error("expected the service account JSON (it starts with {), the same JSON base64 encoded, or a path to the .json file");
    let parsed: Partial<ServiceAccount>;
    try {
        parsed = JSON.parse(text);
    } catch {
        parsed = {
            project_id: looseField(text, "project_id"),
            client_email: looseField(text, "client_email"),
            private_key: looseField(text, "private_key"),
            token_uri: looseField(text, "token_uri"),
        };
    }
    let key = parsed.private_key ?? "";
    if (!key.includes("\n") && key.includes("\\n")) key = key.replace(/\\n/g, "\n");
    if (!parsed.project_id || !parsed.client_email || !key) throw new Error("the service account needs project_id, client_email and private_key");
    if (!key.includes("PRIVATE KEY")) throw new Error("private_key is not a PEM private key");
    crypto.createPrivateKey(key);
    return { project_id: parsed.project_id, client_email: parsed.client_email, private_key: key, token_uri: parsed.token_uri };
}

function readAccount(): ServiceAccount | null {
    if (cachedAccount !== undefined) return cachedAccount;
    const file = process.env.FCM_SERVICE_ACCOUNT_FILE?.trim() || (fs.existsSync(DEFAULT_ACCOUNT_FILE) ? DEFAULT_ACCOUNT_FILE : undefined);
    const inline = process.env.FCM_SERVICE_ACCOUNT?.trim();
    if (!inline && !file) {
        accountProblem = "no service account: put the Firebase JSON in secrets/fcm-service-account.json or set FCM_SERVICE_ACCOUNT";
        return (cachedAccount = null);
    }
    try {
        let raw = inline ?? "";
        if (!raw) {
            if (!fs.existsSync(file!)) throw new Error(`FCM_SERVICE_ACCOUNT_FILE points to ${file}, which does not exist inside the container`);
            raw = fs.readFileSync(file!, "utf8");
        }
        cachedAccount = parseServiceAccount(raw);
        accountProblem = null;
        console.log(`[FCM] push to the Android app is on, Firebase project ${cachedAccount.project_id}`);
    } catch (e) {
        accountProblem = `the service account could not be read: ${(e as Error).message}`;
        console.error(`[FCM] ${accountProblem}; push to the Android app stays off`);
        cachedAccount = null;
    }
    return cachedAccount;
}

/** Why push is off, in words an admin can act on (never includes secret values). */
export function fcmProblem(): string | null {
    if (!readAccount()) return accountProblem ?? "the service account is missing";
    if (!process.env.FCM_ANDROID_APP_ID?.trim()) return "FCM_ANDROID_APP_ID is not set";
    if (!process.env.FCM_API_KEY?.trim()) return "FCM_API_KEY is not set";
    if (!Config.get().externalRequests.thirdParty) return "requests to third parties are turned off in the instance config (externalRequests.thirdParty)";
    return null;
}

export function fcmEnabled() {
    return !!readAccount() && !!process.env.FCM_ANDROID_APP_ID?.trim() && !!process.env.FCM_API_KEY?.trim();
}

export function fcmClientConfig(): FcmClientConfig {
    const account = readAccount();
    const enabled = fcmEnabled();
    return {
        enabled,
        project_id: enabled ? (process.env.FCM_PROJECT_ID?.trim() || account?.project_id || null) : null,
        application_id: enabled ? process.env.FCM_ANDROID_APP_ID!.trim() : null,
        api_key: enabled ? process.env.FCM_API_KEY!.trim() : null,
        sender_id: enabled ? process.env.FCM_SENDER_ID?.trim() || process.env.FCM_ANDROID_APP_ID?.trim().split(":")[1] || null : null,
        problem: fcmProblem(),
    };
}

async function accessToken(): Promise<string> {
    if (cachedToken && cachedToken.expires > Date.now() + 60_000) return cachedToken.token;
    if (pendingToken) return pendingToken;
    pendingToken = (async () => {
        const account = readAccount();
        if (!account) throw new Error("FCM is not configured");
        const now = Math.floor(Date.now() / 1000);
        const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
        const claims = Buffer.from(JSON.stringify({ iss: account.client_email, scope: SCOPE, aud: account.token_uri ?? TOKEN_URL, iat: now, exp: now + 3600 })).toString(
            "base64url",
        );
        const signature = crypto.sign("RSA-SHA256", Buffer.from(`${header}.${claims}`), account.private_key).toString("base64url");
        const res = await fetch(account.token_uri ?? TOKEN_URL, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${header}.${claims}.${signature}` }),
            signal: AbortSignal.timeout(10_000),
        });
        const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
        if (!res.ok || !body.access_token) throw new Error(`Google refused the FCM service account: ${body.error ?? res.status} ${body.error_description ?? ""}`.trim());
        cachedToken = { token: body.access_token, expires: Date.now() + (body.expires_in ?? 3600) * 1000 };
        return body.access_token;
    })().finally(() => (pendingToken = null));
    return pendingToken;
}

export async function sendFcm(token: string, data: Record<string, string | number | boolean | null | undefined>, collapseKey?: string) {
    if (!Config.get().externalRequests.thirdParty || !fcmEnabled()) return { status: 503, gone: false, skipped: true };
    const account = readAccount()!;
    const payload = Object.fromEntries(Object.entries(data).flatMap(([key, value]) => (value === null || value === undefined ? [] : [[key, String(value)]])));
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            message: {
                token,
                data: payload,
                android: { priority: "high", ttl: "86400s", ...(collapseKey ? { collapse_key: collapseKey } : {}) },
            },
        }),
        signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { status: res.status, gone: false };
    const body = (await res.json().catch(() => ({}))) as { error?: { status?: string; message?: string; details?: { errorCode?: string }[] } };
    const code = body.error?.details?.find((x) => x.errorCode)?.errorCode ?? body.error?.status;
    const gone = res.status === 404 || code === "UNREGISTERED" || (res.status === 400 && /registration token/i.test(body.error?.message ?? ""));
    if (!gone) console.warn(`[FCM] delivery failed with ${res.status} ${code ?? ""}: ${body.error?.message ?? ""}`);
    return { status: res.status, gone };
}

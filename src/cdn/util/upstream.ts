import { Config } from "@spacebar/util";
import { allowsCdnUpstream } from "../../util/config/types/ExternalRequestConfiguration";
import { Response } from "express";
import { fileTypeFromBuffer } from "file-type";
import { storage } from "./Storage";

const EXTENSION_TYPES: Record<string, string> = {
    svg: "image/svg+xml",
    json: "application/json",
    lottie: "application/json",
    riv: "application/octet-stream",
    webm: "video/webm",
    mp4: "video/mp4",
    mp3: "audio/mpeg",
    ogg: "audio/ogg",
};

export async function sendAsset(res: Response, data: Buffer, name: string) {
    const extension = name.split(".").pop()?.toLowerCase() ?? "";
    const type =
        (await fileTypeFromBuffer(data))?.mime ??
        EXTENSION_TYPES[extension] ??
        (data.subarray(0, 256).toString("utf8").includes("<svg") ? "image/svg+xml" : "application/octet-stream");
    res.set("Content-Type", type);
    return res.send(data);
}

const inflight = new Map<string, Promise<Buffer | null>>();
const unavailable = new Map<string, number>();

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_ASSET_REDIRECTS = 4;

function validAssetRedirect(value: URL): boolean {
    // Redirects are useful for Discord's media CDN, but must never turn an allowlisted asset
    // fetch into an arbitrary URL fetch. Only HTTPS Discord CDN hosts are accepted.
    const host = value.hostname.toLowerCase();
    const trustedHost = host === "cdn.discordapp.com" || host === "discordapp.net" || host.endsWith(".discordapp.net");
    return (
        trustedHost &&
        value.protocol === "https:" &&
        !value.username &&
        !value.password &&
        !value.port &&
        !/%2f|%5c/i.test(value.pathname)
    );
}

async function fetchTrustedAsset(url: string): Promise<Buffer | null> {
    let current = new URL(url);
    for (let redirects = 0; redirects <= MAX_ASSET_REDIRECTS; redirects++) {
        const response = await fetch(current, { signal: AbortSignal.timeout(15000), redirect: "manual" });
        if (REDIRECT_STATUSES.has(response.status)) {
            const location = response.headers.get("location");
            await response.body?.cancel().catch(() => {});
            if (!location || redirects === MAX_ASSET_REDIRECTS) return null;
            let next: URL;
            try {
                next = new URL(location, current);
            } catch {
                return null;
            }
            if (!validAssetRedirect(next)) return null;
            current = next;
            continue;
        }
        if (!response.ok) {
            await response.body?.cancel().catch(() => {});
            return null;
        }
        return Buffer.from(await response.arrayBuffer());
    }
    return null;
}

export function fetchUpstreamAsset(path: string, url: string): Promise<Buffer | null> {
    const pending = inflight.get(path);
    if (pending) return pending;
    const task = (async () => {
        try {
            const cached = await storage.get(path);
            if (cached) return cached;
            if (!allowsCdnUpstream(Config.get().externalRequests, url)) return null;
            if ((unavailable.get(path) ?? 0) > Date.now()) return null;
            if (unavailable.size >= 1024) unavailable.delete(unavailable.keys().next().value!);
            unavailable.set(path, Date.now() + 30_000);
            const buffer = await fetchTrustedAsset(url);
            if (!buffer) return null;
            await storage.set(path, buffer, "system:cache");
            unavailable.delete(path);
            return buffer;
        } catch {
            return null;
        } finally {
            inflight.delete(path);
        }
    })();
    inflight.set(path, task);
    return task;
}

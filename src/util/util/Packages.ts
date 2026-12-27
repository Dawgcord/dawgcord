/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs";
import path from "node:path";

export type PackageChannel = "stable" | "developer";
export type PackageApp = "desktop" | "native" | "android" | "ios";
export type PackagePlatform = "win32" | "darwin" | "linux" | "android" | "ios";

export interface PackageFile {
    platform: PackagePlatform;
    arch: string;
    kind: string;
    file: string;
    size: number | null;
    sha256: string | null;
}

export interface PackageRelease {
    app: PackageApp;
    channel: PackageChannel;
    version: string;
    files: PackageFile[];
}

const CHANNELS: Record<string, PackageChannel> = { stable: "stable", production: "stable", latest: "stable", developer: "developer", dev: "developer", canary: "developer" };
const PLATFORMS: Record<string, PackagePlatform> = {
    win32: "win32",
    windows: "win32",
    win: "win32",
    darwin: "darwin",
    macos: "darwin",
    mac: "darwin",
    linux: "linux",
    android: "android",
    ios: "ios",
};
const ARCHES: Record<string, string> = { x64: "x64", amd64: "x64", x86_64: "x64", arm64: "arm64", aarch64: "arm64", universal: "universal" };
const SAFE_PATH = /^(?:[A-Za-z0-9][A-Za-z0-9._ -]{0,127}\/){0,3}[A-Za-z0-9][A-Za-z0-9._ -]{0,127}$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

/** What `setup` means on each platform, best first. */
const SETUP: Record<PackagePlatform, string[]> = {
    win32: ["exe", "msi", "zip"],
    darwin: ["dmg", "zip"],
    linux: ["appimage", "deb", "rpm", "tar", "flatpak"],
    android: ["apk"],
    ios: ["ipa"],
};

export const packageChannel = (value: string) => CHANNELS[value.toLowerCase()] ?? null;
export const packagePlatform = (value: string) => PLATFORMS[value.toLowerCase()] ?? null;
export const packageArch = (value: string) => ARCHES[value.toLowerCase()] ?? null;
export const PACKAGE_APPS: PackageApp[] = ["desktop", "native", "android", "ios"];

const kindOf = (file: string) => {
    const lower = file.toLowerCase();
    for (const [suffix, kind] of [
        [".exe", "exe"],
        [".msi", "msi"],
        [".dmg", "dmg"],
        [".zip", "zip"],
        [".appimage", "appimage"],
        [".deb", "deb"],
        [".rpm", "rpm"],
        [".tar.gz", "tar"],
        [".flatpak", "flatpak"],
        [".apk", "apk"],
        [".ipa", "ipa"],
    ])
        if (lower.endsWith(suffix)) return kind;
    return null;
};

const archOf = (file: string, platform: PackagePlatform, slot?: string) => {
    if (slot && ARCHES[slot]) return ARCHES[slot];
    const lower = file.toLowerCase();
    if (/arm64|aarch64/.test(lower)) return "arm64";
    if (/universal/.test(lower) || platform === "darwin") return "universal";
    return "x64";
};

const read = (root: string, file: string) => {
    try {
        return fs.readFileSync(path.join(root, file), "utf8");
    } catch {
        return null;
    }
};

const sizeOf = (root: string, file: string) => {
    try {
        const stat = fs.statSync(path.join(root, file));
        return stat.isFile() ? stat.size : null;
    } catch {
        return null;
    }
};

const OS_KEYS: Record<string, PackagePlatform> = { windows: "win32", macos: "darwin", linux: "linux" };

/** The files a desktop manifest (latest.yml or latest-native.yml, block or flow style) lists, with the platform and architecture slot they sit under. */
export function desktopManifestFiles(text: string) {
    const files: { platform: PackagePlatform; slot?: string; file: string; sha256: string | null }[] = [];
    const stack: { indent: number; key: string }[] = [];
    let open: { platform: PackagePlatform; slot?: string; file?: string; sha256?: string } | null = null;
    const flush = () => {
        if (open?.file) files.push({ platform: open.platform, slot: open.slot, file: open.file, sha256: open.sha256 ?? null });
        open = null;
    };
    for (const raw of text.split("\n")) {
        if (!raw.trim() || raw.trim().startsWith("#")) continue;
        const indent = raw.length - raw.trimStart().length;
        const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(raw.trim());
        if (!match) continue;
        const [, key, rest] = match;
        if (key === "file" || key === "sha256") {
            if (open) open[key] = rest.replace(/^['"]|['"]$/g, "");
            continue;
        }
        if (key === "size" || key === "sha512") continue;
        flush();
        while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
        stack.push({ indent, key });
        const platform = OS_KEYS[stack[0]?.key ?? ""];
        if (!platform || stack.length < 2) continue;
        const slot = stack.slice(1).map((s) => s.key).find((k) => ARCHES[k]);
        const flow = /^\{(.*)\}$/.exec(rest.trim());
        if (flow) {
            const field = (name: string) => new RegExp(`(?:^|,)\\s*${name}:\\s*['"]?([^,'"}]+)['"]?`).exec(flow[1])?.[1]?.trim();
            const file = field("file");
            if (file) files.push({ platform, slot, file, sha256: field("sha256") ?? null });
        } else if (!rest.trim()) open = { platform, slot };
    }
    flush();
    return files;
}

const field = (text: string, key: string) => text.match(new RegExp(`^${key}:\\s*['"]?([^'"\\s]+)`, "m"))?.[1] ?? null;

/** The release an app publishes in a channel, read from the same files the apps' updaters read. */
export function packageRelease(root: string, app: PackageApp, channel: PackageChannel): PackageRelease | null {
    const prefix = channel === "developer" ? "developer/" : "";
    const files: PackageFile[] = [];
    let version: string | null = null;
    if (app === "desktop" || app === "native") {
        const text = read(root, `${prefix}${app === "native" ? "latest-native.yml" : "latest.yml"}`);
        if (!text) return null;
        version = field(text, "version");
        for (const entry of desktopManifestFiles(text)) {
            const kind = kindOf(entry.file);
            const file = `${prefix}${entry.file}`;
            if (!kind || !SAFE_PATH.test(file)) continue;
            files.push({ platform: entry.platform, arch: archOf(entry.file, entry.platform, entry.slot), kind, file, size: sizeOf(root, file), sha256: entry.sha256 });
        }
    } else {
        const folder = `${app}${channel === "developer" ? "/developer" : ""}`;
        let manifest: Record<string, unknown> = {};
        try {
            manifest = JSON.parse(read(root, `${folder}/latest.json`) ?? "null") ?? {};
        } catch {
            return null;
        }
        version = String((app === "android" ? manifest.versionName : manifest.version) ?? "") || null;
        const listed = app === "android" && typeof manifest.apk === "string" ? `${folder}/${manifest.apk}` : typeof manifest.file === "string" ? manifest.file : null;
        if (listed && SAFE_PATH.test(listed) && kindOf(listed))
            files.push({
                platform: app,
                arch: "universal",
                kind: kindOf(listed)!,
                file: listed,
                size: sizeOf(root, listed),
                sha256: typeof manifest.sha256 === "string" ? manifest.sha256 : null,
            });
    }
    if (!version || !VERSION.test(version)) return null;
    if (channel === "stable" && version.includes("-")) return null;
    return { app, channel, version, files: files.filter((file) => file.size !== null) };
}

export const packageKinds = (platform: PackagePlatform) => ["setup", ...SETUP[platform]];

/** The file for `kind` ("setup" picks the platform's usual installer), for `version` ("latest" or the published one, or an older file still in the folder). */
export function resolvePackage(root: string, release: PackageRelease, platform: PackagePlatform, arch: string, version: string, kind: string) {
    const candidates = release.files.filter((file) => file.platform === platform && (file.arch === arch || file.arch === "universal" || arch === "universal"));
    const wanted = kind === "setup" ? SETUP[platform] : [kind];
    const pick = wanted.map((k) => candidates.find((file) => file.kind === k)).find(Boolean);
    if (!pick) return null;
    if (version === "latest" || version === release.version) return { ...pick, version: release.version };
    if (!VERSION.test(version) || (release.channel === "stable" && version.includes("-"))) return null;
    const older = pick.file.split(release.version).join(version);
    if (older === pick.file || !SAFE_PATH.test(older)) return null;
    const size = sizeOf(root, older);
    return size === null ? null : { ...pick, file: older, size, sha256: null, version };
}

/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs";
import path from "node:path";
import { ASSETS_FOLDER } from "./Constants";

export const releasesFolder = () => {
    if (process.env.RELEASES_DIR) return path.resolve(process.env.RELEASES_DIR);
    const folder = path.join(ASSETS_FOLDER, "..", "installation-files");
    const legacy = path.join(ASSETS_FOLDER, "releases");
    return path.resolve(!fs.existsSync(folder) && fs.existsSync(legacy) ? legacy : folder);
};

export type ReleasePlatform = "windows" | "macos" | "linux" | "android" | "ios";

export interface ReleaseFile {
    kind: string;
    label: string;
    href: string;
    size: number | null;
    open?: boolean;
}

export interface Release {
    id: ReleasePlatform;
    platform: string;
    version: string;
    notes: string | null;
    files: ReleaseFile[];
}

const SAFE_FILE = /^[A-Za-z0-9][A-Za-z0-9._ -]{0,127}$/;

const readRelease = (root: string, file: string) => {
    try {
        return fs.readFileSync(path.join(root, file), "utf8");
    } catch {
        return null;
    }
};

const sizeOf = (root: string, href: string) => {
    try {
        return fs.statSync(path.join(root, href)).size;
    } catch {
        return null;
    }
};

const listedFile = (root: string, folder: string, file: string | undefined) =>
    file && SAFE_FILE.test(file) && fs.existsSync(path.join(root, folder, file)) ? `${folder}/${file}` : null;

const kindOf = (file: string) => {
    const lower = file.toLowerCase();
    if (lower.endsWith(".exe")) return "exe";
    if (lower.endsWith(".dmg")) return "dmg";
    if (lower.endsWith(".zip")) return "zip";
    if (lower.endsWith(".appimage")) return "appimage";
    if (lower.endsWith(".deb")) return "deb";
    if (lower.endsWith(".rpm")) return "rpm";
    if (lower.endsWith(".tar.gz")) return "tar";
    if (lower.endsWith(".flatpak")) return "flatpak-bundle";
    return "file";
};

export const describeRelease = (file: string) => {
    const lower = file.toLowerCase();
    const arch = /arm64|aarch64/.test(lower) ? " (ARM)" : /universal/.test(lower) ? " (Intel and Apple silicon)" : "";
    if (lower.endsWith(".exe")) return `Installer${arch}`;
    if (lower.endsWith(".dmg")) return `Disk image (Intel and Apple silicon)`;
    if (lower.endsWith(".zip")) return `ZIP (used for automatic updates)${arch}`;
    if (lower.endsWith(".appimage")) return `AppImage${arch}`;
    if (lower.endsWith(".deb")) return `Debian/Ubuntu package${arch}`;
    if (lower.endsWith(".rpm")) return `RPM package${arch}`;
    if (lower.endsWith(".tar.gz")) return `Archive${arch}`;
    if (lower.endsWith(".flatpak")) return "Flatpak bundle";
    return file;
};

const PREFERRED: Record<string, string[]> = {
    win: ["exe", "zip"],
    macos: ["dmg", "zip"],
    linux: ["appimage", "flatpak", "deb", "rpm", "tar", "flatpak-bundle"],
};

const PLATFORMS: [string, ReleasePlatform, string][] = [
    ["win", "windows", "Windows"],
    ["macos", "macos", "macOS"],
    ["linux", "linux", "Linux"],
];

// The desktop app's update feed. The native app writes latest-native.yml (one `file:` per line in flow style:
// `x64: { file: win/x.exe, size: 1, ... }`), the Electron app writes latest.yml (block style, `file:` on its own line).
// The native feed wins when it lists installers; latest.yml is the fallback, so promoting the native app by copying
// latest-native.yml over latest.yml keeps working too.
const DESKTOP_MANIFESTS = ["latest-native.yml", "latest.yml"];

const desktopReleases = (root: string): Release[] => {
    for (const manifest of DESKTOP_MANIFESTS) {
        const releases = desktopManifestReleases(root, manifest);
        if (releases.length) return releases;
    }
    return [];
};

const desktopManifestReleases = (root: string, manifest: string): Release[] => {
    const text = readRelease(root, manifest);
    const version = text?.match(/^version:\s*['\"]?([^'\"\s]+)/m)?.[1];
    if (!text || !version) return [];
    const byFolder = new Map<string, ReleaseFile[]>();
    for (const [, folder, file] of text.matchAll(/(?:^|[\s{,])file:\s*['\"]?(win|macos|linux)\/([^'\",\s/}]+)['\"]?/gm)) {
        const href = listedFile(root, folder, file);
        if (!href) continue;
        const list = byFolder.get(folder) ?? [];
        if (!list.some((entry) => entry.href === href)) list.push({ kind: kindOf(file), label: describeRelease(file), href, size: sizeOf(root, href) });
        byFolder.set(folder, list);
    }
    if (fs.existsSync(path.join(root, "linux", "dawgcord.flatpakrepo")))
        byFolder.set("linux", [
            ...(byFolder.get("linux") ?? []),
            { kind: "flatpak", label: "Flatpak repository (add it once, then update with flatpak update)", href: "linux/dawgcord.flatpakrepo", size: null, open: true },
        ]);
    const notes = text.match(/^(?:releaseNotes|notes):\s*['"]?(.+?)['"]?\s*$/m)?.[1] ?? null;
    return PLATFORMS.flatMap(([folder, id, platform]) => {
        const files = byFolder.get(folder);
        if (!files?.length) return [];
        const order = PREFERRED[folder] ?? [];
        files.sort((a, b) => (order.indexOf(a.kind) + 1 || 99) - (order.indexOf(b.kind) + 1 || 99));
        return [{ id, platform, version, notes, files }];
    });
};

const androidRelease = (root: string): Release | null => {
    try {
        const manifest = JSON.parse(readRelease(root, "android/latest.json") ?? "null");
        const href = listedFile(root, "android", manifest?.apk);
        if (!href) return null;
        return {
            id: "android",
            platform: "Android",
            version: String(manifest.versionName ?? manifest.versionCode),
            notes: typeof manifest.notes === "string" ? manifest.notes : null,
            files: [{ kind: "apk", label: "APK", href, size: sizeOf(root, href) }],
        };
    } catch {
        return null;
    }
};

const iosRelease = (root: string): Release | null => {
    try {
        const manifest = JSON.parse(readRelease(root, "ios/latest.json") ?? "null");
        const href = listedFile(root, "ios", manifest?.ipa);
        if (!href) return null;
        const files: ReleaseFile[] = [{ kind: "ipa", label: "IPA (install it with SideStore, AltStore or Sideloadly)", href, size: sizeOf(root, href) }];
        if (listedFile(root, "ios", "altstore.json"))
            files.push({ kind: "source", label: "Source for SideStore and AltStore (add it there to get updates)", href: "ios/altstore.json", size: null, open: true });
        return {
            id: "ios",
            platform: "iPhone & iPad",
            version: String(manifest.version ?? manifest.build),
            notes: typeof manifest.notes === "string" ? manifest.notes : null,
            files,
        };
    } catch {
        return null;
    }
};

// Short, stable package URLs (served by src/api/routes_toplevel/pkgs.ts on pkgs.<domain>), for example
// https://pkgs.dawgcord.lol/native/stable/win32/x64/latest/setup. They always point at the newest published file.
// Override the host with PACKAGES_URL. Returns null for anything that has no package URL, so callers keep their /download/ link.
const PACKAGES_ORIGIN = (process.env.PACKAGES_URL || "https://pkgs.dawgcord.lol").replace(/\/+$/, "");

const PACKAGE_KINDS: [string, string][] = [
    [".exe", "exe"],
    [".dmg", "dmg"],
    [".zip", "zip"],
    [".appimage", "appimage"],
    [".deb", "deb"],
    [".rpm", "rpm"],
    [".tar.gz", "tar"],
    [".flatpak", "flatpak"],
    [".apk", "apk"],
    [".ipa", "ipa"],
];

export const packageUrl = (href: string): string | null => {
    const parts = href.split("/");
    if (parts.length !== 2) return null;
    const [folder, name] = parts;
    const lower = name.toLowerCase();
    const kind = PACKAGE_KINDS.find(([suffix]) => lower.endsWith(suffix))?.[1];
    if (!kind) return null;
    const arch = /arm64|aarch64/.test(lower) ? "arm64" : "x64";
    switch (folder) {
        case "win":
            return kind === "exe" ? `${PACKAGES_ORIGIN}/native/stable/win32/${arch}/latest/setup` : null;
        case "macos":
            return kind === "dmg" || kind === "zip" ? `${PACKAGES_ORIGIN}/native/stable/darwin/universal/latest/${kind}` : null;
        case "linux":
            return `${PACKAGES_ORIGIN}/native/stable/linux/${arch}/latest/${kind}`;
        case "android":
            return kind === "apk" ? `${PACKAGES_ORIGIN}/android/stable/android/universal/latest/apk` : null;
        case "ios":
            return kind === "ipa" ? `${PACKAGES_ORIGIN}/ios/stable/ios/universal/latest/ipa` : null;
        default:
            return null;
    }
};

export const availableReleases = (root = releasesFolder()): Release[] =>
    [...desktopReleases(root), androidRelease(root), iosRelease(root)].filter((entry): entry is Release => !!entry);

export type Platform = ReleasePlatform | "web";

export const detectPlatform = (userAgent = "", hintPlatform = ""): Platform => {
    const hint = hintPlatform.replace(/"/g, "").toLowerCase();
    if (/iphone|ipad|ipod/i.test(userAgent) || hint === "ios") return "ios";
    if (/android/i.test(userAgent) || hint === "android") return "android";
    if (/cros/i.test(userAgent) || hint === "chrome os" || hint === "chromeos") return "web";
    if (/windows/i.test(userAgent) || hint === "windows") return "windows";
    if (/macintosh|mac os x/i.test(userAgent) || hint === "macos") return "macos";
    if (/linux|x11/i.test(userAgent) || hint === "linux") return "linux";
    return "web";
};

export const formatSize = (bytes: number | null) => {
    if (!bytes) return "";
    if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(bytes >= 100 * 1024 * 1024 ? 0 : 1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

export const PLATFORM_ICONS: Record<Platform, string> = {
    windows: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.1 10.2 4v7.3H3zm8.2-1.3L21 2.4v8.9h-9.8zM3 12.7h7.2V20L3 18.9zm8.2 0H21v8.9l-9.8-1.4z"/></svg>`,
    macos: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-2-.9-3.2-.8-1.7 0-3.2 1-4 2.4-1.7 3-.4 7.3 1.2 9.7.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8s1.9.8 3.2.8c1.3 0 2.1-1.2 2.9-2.4.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.4-1-2.4-3.9ZM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.5 2.8-1.3Z"/></svg>`,
    linux: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c-2.2 0-3.6 1.8-3.6 4.4 0 1.2.3 2 .3 2.6 0 .9-1.7 2.4-2.7 4.4-.9 1.8-1.3 3.4-.7 4.2-.9.4-1.8.9-1.8 1.7 0 1.2 2 1.3 3.4 1.7 1.2.3 1.9 1 3 1 .9 0 1.4-.4 1.6-.9h1.2c.2.5.7.9 1.6.9 1.1 0 1.8-.7 3-1 1.4-.4 3.4-.5 3.4-1.7 0-.8-.9-1.3-1.8-1.7.6-.8.2-2.4-.7-4.2-1-2-2.7-3.5-2.7-4.4 0-.6.3-1.4.3-2.6C15.6 3.8 14.2 2 12 2Zm-1.6 4.4c.5 0 .8.5.8 1.1 0 .3-.1.6-.3.8l-.6-.2c.1-.2.2-.4.2-.6 0-.3-.1-.5-.3-.5s-.3.2-.3.5v.2l-.6-.2v-.1c0-.6.4-1 1.1-1Zm3.2 0c.6 0 1 .4 1 1v.2l-.6.2v-.3c0-.3-.2-.5-.4-.5s-.3.2-.3.5c0 .2.1.4.2.5l-.6.3a1.4 1.4 0 0 1-.3-.8c0-.6.4-1.1 1-1.1ZM12 9.2c.9 0 2 .6 2 1s-1.1 1.2-2 1.2-2-.8-2-1.2 1.1-1 2-1Z"/></svg>`,
    android: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m17.6 9.5 1.8-3.1a.4.4 0 1 0-.7-.4l-1.8 3.1a11 11 0 0 0-9.8 0L5.3 6a.4.4 0 0 0-.7.4l1.8 3.1A10.4 10.4 0 0 0 1.5 18h21a10.4 10.4 0 0 0-4.9-8.5ZM7 15.4a1 1 0 1 1 1-1 1 1 0 0 1-1 1Zm10 0a1 1 0 1 1 1-1 1 1 0 0 1-1 1Z"/></svg>`,
    ios: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10.5 18.5h3"/></svg>`,
    web: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`,
};

export const DOWNLOAD_ARROW = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 17h12"/></svg>`;
export const GUIDE_ARROW = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h12M10 4l6 6-6 6"/></svg>`;

export interface PlatformInfo {
    name: string;
    i18n: string;
    requirement: string;
    description: string;
    guide: string;
}

export const PLATFORM_INFO: Record<Platform, PlatformInfo> = {
    windows: {
        name: "Windows",
        i18n: "windows",
        requirement: "Windows 10 and 11",
        description: "The desktop app with notifications, a tray icon, game activity and automatic updates.",
        guide: "https://docs.dawgcord.lol/install/windows",
    },
    macos: {
        name: "macOS",
        i18n: "macos",
        requirement: "Intel and Apple silicon",
        description: "A disk image for any Mac. Dawgcord tells you when a new version is out.",
        guide: "https://docs.dawgcord.lol/install/macos",
    },
    linux: {
        name: "Linux",
        i18n: "linux",
        requirement: "AppImage, Flatpak, .deb and .rpm",
        description: "The AppImage runs on almost every distribution and updates itself. Flatpak and packages are below.",
        guide: "https://docs.dawgcord.lol/install/linux",
    },
    android: {
        name: "Android",
        i18n: "android",
        requirement: "Android 8 and newer",
        description: "The full app with push notifications, calls and screen sharing.",
        guide: "https://docs.dawgcord.lol/install/android",
    },
    ios: {
        name: "iPhone & iPad",
        i18n: "ios",
        requirement: "iOS 17 and newer",
        description: "Installed with SideStore, AltStore or Sideloadly and a free Apple Account. The guide has every way to do it, with and without a computer.",
        guide: "https://docs.dawgcord.lol/install/ios",
    },
    web: {
        name: "Browser",
        i18n: "web",
        requirement: "Any modern browser",
        description: "Nothing to install: open it in Chrome, Firefox, Safari or Edge on any computer or phone.",
        guide: "https://docs.dawgcord.lol/install/download",
    },
};

export const PLATFORM_ORDER: Platform[] = ["windows", "macos", "linux", "android", "ios", "web"];

export interface Primary {
    platform: Platform;
    href: string;
    label: string;
    note: string;
    download: boolean;
}

export const primaryFor = (platform: Platform, releases: Release[]): Primary => {
    const release = releases.find((r) => r.id === platform);
    const file = release?.files[0];
    if (platform === "web" || !release || !file) {
        return { platform: "web", href: "/app", label: "Open in your browser", note: "No download needed. Apps for every platform are below.", download: false };
    }
    if (platform === "ios") {
        return {
            platform,
            href: PLATFORM_INFO.ios.guide,
            label: "Get it for iPhone & iPad",
            note: `Version ${release.version} · ${PLATFORM_INFO.ios.requirement} · installed with SideStore or AltStore`,
            download: false,
        };
    }
    const size = formatSize(file.size);
    const label = platform === "macos" ? "Download for Mac" : `Download for ${PLATFORM_INFO[platform].name}`;
    const requirement = platform === "linux" ? "AppImage for most distributions" : PLATFORM_INFO[platform].requirement;
    return { platform, href: file.href, label, note: [`Version ${release.version}`, requirement, size].filter(Boolean).join(" · "), download: !file.open };
};

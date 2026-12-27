/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs";
import path from "node:path";
import express, { Request, Response, Router } from "express";
import {
    availableReleases,
    brandPage,
    Config,
    detectPlatform,
    DOWNLOAD_ARROW,
    formatSize,
    GUIDE_ARROW,
    PLATFORM_ICONS as ICONS,
    PLATFORM_INFO as INFO,
    packageUrl,
    Platform,
    primaryFor,
    PUBLIC_ASSETS_FOLDER,
    Release,
    releasesFolder,
} from "@spacebar/util";

const router = Router({ mergeParams: true });

export const RELEASES_FOLDER = releasesFolder();

/**
 * DOWNLOAD PAGE EDITING
 *
 * Keep page content choices here instead of scattering them across the renderer:
 * - `platforms` controls which platform cards appear (the Browser card is intentionally omitted).
 * - `labels` controls the option labels shown in each platform dropdown.
 * - `assetVersion` is the cache key for the download page's own JS and shared CSS.
 *
 * Actual download URLs and available files always come from Releases.ts / the release manifests.
 */
const DOWNLOAD_PAGE_CONFIG = {
    platforms: ["windows", "macos", "linux", "android", "ios"] as Platform[],
    assetVersion: "20261031-build-10",
    fileKinds: {
        windows: ["exe"], // Hide updater ZIPs when installers are available.
        macos: ["dmg"],
        android: ["apk"],
    } as Partial<Record<Platform, string[]>>,
    noArrowFileKinds: ["flatpak"], // These are setup/import actions, not direct downloads.
    labels: {
        chooseDownload: "Choose download",
        windowsX64: "x64",
        windowsArm64: "ARM64",
        altStore: "AltStore",
        sideStore: "SideStore",
        ipa: "IPA",
    },
    fileLabels: {
        exe: "Windows installer",
        zip: "ZIP archive",
        dmg: "Disk image (.dmg)",
        appimage: "AppImage",
        deb: ".deb package (Ubuntu, Debian, Mint)",
        rpm: ".rpm package (Fedora, openSUSE)",
        tar: ".tar.gz archive",
        flatpak: "Flatpak repository",
        "flatpak-bundle": "Flatpak bundle",
        apk: "APK",
        ipa: "IPA",
    } as Record<string, string>,
};

const MANIFEST = /\.(json|ya?ml|sig|blockmap)$/i;
const TYPES: Record<string, string> = {
    ".apk": "application/vnd.android.package-archive",
    ".ipa": "application/octet-stream",
    ".png": "image/png",
    ".exe": "application/vnd.microsoft.portable-executable",
    ".appimage": "application/octet-stream",
    ".deb": "application/vnd.debian.binary-package",
    ".rpm": "application/x-rpm",
    ".dmg": "application/x-apple-diskimage",
    ".zip": "application/zip",
    ".gz": "application/gzip",
    ".yml": "text/yaml; charset=utf-8",
    ".yaml": "text/yaml; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".sig": "text/plain; charset=utf-8",
    ".blockmap": "application/octet-stream",
    ".flatpakrepo": "application/vnd.flatpak.repo",
};

export const releaseHeaders = (res: Response, file: string) => {
    const extension = path.extname(file).toLowerCase();
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Content-Security-Policy", "default-src 'none'; sandbox");
    if (TYPES[extension]) res.type(TYPES[extension]);
    if (MANIFEST.test(file)) res.set("Cache-Control", "no-cache");
    else {
        res.set("Cache-Control", "public, max-age=86400");
        res.attachment(path.basename(file));
    }
};

// Release files link to the short pkgs URL; anything without one keeps its relative /download/ link.
const fileUrl = (href: string) => packageUrl(href) ?? href;

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const fileLabel = (file: Release["files"][number]) => {
    const arch = /arm64|aarch64/i.test(file.href) ? " (ARM64)" : "";
    return (DOWNLOAD_PAGE_CONFIG.fileLabels[file.kind] ?? file.label) + arch;
};

type DropdownOption = {
    url: string;
    label: string;
    translationKey?: string;
    size?: string;
    download?: boolean;
    arrow?: string | false;
};

const chevron = `<svg class="download-dropdown-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg>`;

const renderDropdownOption = (option: DropdownOption) => {
    const label = option.translationKey
        ? `<span data-i18n="${escapeHtml(option.translationKey)}">${escapeHtml(option.label)}</span>`
        : `<span>${escapeHtml(option.label)}</span>`;
    const trailing = option.size
        ? `<span class="size">${escapeHtml(option.size)}</span>`
        : option.arrow === false
          ? ""
          : option.arrow ?? DOWNLOAD_ARROW;
    return `<a class="download-dropdown-option" href="${escapeHtml(option.url)}"${option.download ? " download" : ""}>${label}${trailing}</a>`;
};

const renderDropdown = (options: DropdownOption[]) => {
    if (!options.length) return `<p class="soon" data-i18n="notYet">Not available yet.</p>`;
    // Only one file for this platform: skip the dropdown and show one direct button.
    if (options.length === 1) {
        const only = options[0];
        const size = only.size ? `<span class="size">${escapeHtml(only.size)}</span>` : "";
        return `<a class="download-direct" href="${escapeHtml(only.url)}"${only.download ? " download" : ""}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 17h12"/></svg><span class="direct-label">Download ${escapeHtml(only.label)}</span>${size}</a>`;
    }
    return `<details class="download-dropdown"><summary class="download-dropdown-trigger"><span data-i18n="chooseDownload">${DOWNLOAD_PAGE_CONFIG.labels.chooseDownload}</span>${chevron}</summary><div class="download-dropdown-menu">${options.map(renderDropdownOption).join("")}</div></details>`;
};

const windowsOptions = (release: Release): DropdownOption[] => {
    // Prefer real installers over update ZIPs. If no installer is published, expose the files that exist.
    const preferredKinds = DOWNLOAD_PAGE_CONFIG.fileKinds.windows ?? ["exe"];
    const installers = release.files.filter((file) => preferredKinds.includes(file.kind));
    const files = installers.length ? installers : release.files;
    const allNames = files.map((file) => `${file.href} ${file.label}`).join(" ");
    const hasArm64 = /arm64|aarch64/i.test(allNames);
    const hasX64 = /(?:x64|x86_64|amd64)/i.test(allNames);

    return files
        .map((file) => {
            const name = `${file.href} ${file.label}`;
            let label = fileLabel(file);
            let translationKey: string | undefined;
            if (file.kind === "exe") {
                if (/arm64|aarch64/i.test(name)) {
                    label = DOWNLOAD_PAGE_CONFIG.labels.windowsArm64;
                    translationKey = "windowsArm64";
                } else if (hasArm64 || hasX64 || files.length === 1) {
                    label = DOWNLOAD_PAGE_CONFIG.labels.windowsX64;
                    translationKey = "windowsX64";
                }
            }
            return {
                url: fileUrl(file.href),
                label,
                translationKey,
                size: formatSize(file.size),
                download: !file.open,
            };
        })
        .sort((a, b) => {
            const rank = (label: string) =>
                label === DOWNLOAD_PAGE_CONFIG.labels.windowsX64 ? 0 : label === DOWNLOAD_PAGE_CONFIG.labels.windowsArm64 ? 1 : 2;
            return rank(a.label) - rank(b.label);
        });
};

const fileOptions = (platform: Platform, release: Release): DropdownOption[] => {
    if (platform === "windows") return windowsOptions(release);

    let files = release.files;
    const preferredKinds = DOWNLOAD_PAGE_CONFIG.fileKinds[platform];
    if (preferredKinds) {
        const preferredFiles = files.filter((file) => preferredKinds.includes(file.kind));
        if (preferredFiles.length) files = preferredFiles;
    }

    return files.map((file) => ({
        url: fileUrl(file.href),
        label: fileLabel(file),
        size: formatSize(file.size),
        download: !file.open,
        arrow: DOWNLOAD_PAGE_CONFIG.noArrowFileKinds.includes(file.kind) ? false : undefined,
    }));
};

const iosOptions = (release: Release, origin: string): DropdownOption[] => {
    const source = release.files.find((file) => file.kind === "source");
    const ipa = release.files.find((file) => file.kind === "ipa");
    const sourceUrl = source && origin ? `${origin}/download/${source.href}` : null;
    const options: DropdownOption[] = [];

    // Keep the order and labels here easy to change: AltStore, SideStore, then the raw IPA.
    if (sourceUrl) {
        const encodedSource = encodeURIComponent(sourceUrl);
        options.push(
            {
                url: `altstore://source?url=${encodedSource}`,
                label: DOWNLOAD_PAGE_CONFIG.labels.altStore,
                translationKey: "altStore",
                arrow: false,
            },
            {
                url: `sidestore://source?url=${encodedSource}`,
                label: DOWNLOAD_PAGE_CONFIG.labels.sideStore,
                translationKey: "sideStore",
                arrow: false,
            },
        );
    }

    if (ipa) {
        options.push({
            url: fileUrl(ipa.href),
            label: DOWNLOAD_PAGE_CONFIG.labels.ipa,
            translationKey: "ipa",
            size: formatSize(ipa.size),
            download: true,
        });
    }

    return options;
};

const card = (platform: Platform, releases: Release[], current: Platform, origin: string) => {
    const info = INFO[platform];
    const release = releases.find((entry) => entry.id === platform);
    const isCurrent = platform === current;
    const head = `<div class="card-head"><span class="os-icon">${ICONS[platform]}</span><div><h3 data-i18n="${info.i18n}">${escapeHtml(info.name)}</h3><p class="meta">${release ? `<span data-i18n="version">Version</span> ${escapeHtml(release.version)} · ` : ""}<span data-i18n="${info.i18n}Req">${escapeHtml(info.requirement)}</span></p></div></div>`;
    const tag = isCurrent ? `<span class="tag" data-i18n="yourDevice">Your device</span>` : "";
    const description = `<p class="desc" data-i18n="${info.i18n}Desc">${escapeHtml(info.description)}</p>`;
    const guide = `<a class="guide" href="${escapeHtml(info.guide)}"><span data-i18n="guide">Step-by-step guide</span>${GUIDE_ARROW}</a>`;

    let body: string;
    if (!release) {
        body = `<p class="soon" data-i18n="notYet">Not available yet.</p>`;
    } else if (platform === "ios") {
        body = `<div class="files">${renderDropdown(iosOptions(release, origin))}</div>`;
    } else {
        body = `<div class="files">${renderDropdown(fileOptions(platform, release))}</div>`;
    }

    return `<article class="card" id="${platform}"${isCurrent ? " data-current" : ""}>${tag}${head}${description}${body}${guide}</article>`;
};

export const downloadPage = (current: Platform = "web", origin = "") => {
    const releases = availableReleases(RELEASES_FOLDER);
    const primary = primaryFor(current, releases);
    const primaryHref = fileUrl(primary.href);
    const template = fs.readFileSync(path.join(PUBLIC_ASSETS_FOLDER, "download.html"), "utf8");
    const primaryHtml = `${ICONS[primary.platform]}<span>${escapeHtml(primary.label)}</span>${primary.download ? DOWNLOAD_ARROW : GUIDE_ARROW}`;
    const json = JSON.stringify({
        current,
        releases: releases.map((release) => ({
            id: release.id,
            version: release.version,
            files: release.files.map((file) => ({ kind: file.kind, href: fileUrl(file.href), size: file.size, open: !!file.open })),
        })),
    }).replace(/</g, "\\u003c");

    return brandPage(
        template
            .replace("__PRIMARY_HREF__", escapeHtml(primaryHref.startsWith("/") ? primaryHref : encodeURI(primaryHref)))
            .replace("__PRIMARY_DOWNLOAD__", primary.download ? " download" : "")
            .replace("__PRIMARY__", primaryHtml)
            .replace("__PRIMARY_NOTE__", escapeHtml(primary.note))
            .replace("__SECONDARY_HIDDEN__", primary.platform === "web" ? " hidden" : "")
            .replace("__PILLS__", "")
            .replace("__CARDS__", DOWNLOAD_PAGE_CONFIG.platforms.map((platform) => card(platform, releases, current, origin)).join(""))
            .replace("__RELEASES_JSON__", json)
            .replace("<script>__SCRIPT__</script>", `<script src="/assets/download.js?v=${DOWNLOAD_PAGE_CONFIG.assetVersion}" defer></script>`)
            .replace(/site-shell\.css\?v=[^\"' ]+/, `site-shell.css?v=${DOWNLOAD_PAGE_CONFIG.assetVersion}`),
    );
};

router.get("/loading.svg", (_req: Request, res: Response) => {
    const svg = Config.get().client?.loadingSvg;
    res.set("Cache-Control", "no-cache");
    if (!svg) return res.sendStatus(404);
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox");
    res.type("image/svg+xml").send(svg);
});

router.get("/", (req: Request, res: Response) => {
    const [pathname, query] = req.originalUrl.split("?");
    if (!pathname.endsWith("/")) return res.redirect(301, `${pathname}/${query ? `?${query}` : ""}`);
    const platform = detectPlatform(req.get("user-agent") ?? "", req.get("sec-ch-ua-platform") ?? "");
    const host = req.get("host") ?? "";
    const origin = /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `${req.secure || req.get("x-forwarded-proto") === "https" ? "https" : "http"}://${host}` : "";
    res.set("Cache-Control", "no-cache");
    res.set("Vary", "User-Agent, Sec-CH-UA-Platform");
    res.set("Accept-CH", "Sec-CH-UA-Platform");
    res.set("X-Content-Type-Options", "nosniff");
    res.set(
        "Content-Security-Policy",
        "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https://api.dawgcord.lol; img-src 'self' data: https:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
    res.type("html").send(downloadPage(platform, origin));
});

router.use(
    express.static(RELEASES_FOLDER, {
        index: false,
        redirect: false,
        dotfiles: "deny",
        fallthrough: true,
        setHeaders: releaseHeaders,
    }),
);

router.use((_req: Request, res: Response) => {
    res.set("Cache-Control", "no-cache").sendStatus(404);
});

export default router;

/* SPDX-License-Identifier: AGPL-3.0-only */
import fs from "node:fs";
import path from "node:path";

export type ReleaseChannel = "production" | "developer";

export interface ReleaseFeedStatus {
    feed: string;
    channel: ReleaseChannel;
    manifest: string;
    version: string | null;
    build: string | null;
    problems: string[];
}

const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/;

const read = (root: string, file: string) => {
    try {
        return fs.readFileSync(path.join(root, file), "utf8");
    } catch {
        return null;
    }
};

const inside = (root: string, file: string) => {
    const full = path.resolve(root, file);
    return full.startsWith(path.resolve(root) + path.sep) ? full : null;
};

const checkFile = (root: string, file: unknown, size: unknown, problems: string[], label: string) => {
    if (typeof file !== "string" || !file) return problems.push(`${label}: no file name`);
    const full = inside(root, file);
    if (!full) return problems.push(`${label}: ${file} points outside the release folder`);
    const stat = fs.statSync(full, { throwIfNoEntry: false });
    if (!stat?.isFile()) return problems.push(`${label}: ${file} isn't uploaded`);
    if (typeof size === "number" && stat.size !== size) problems.push(`${label}: ${file} is ${stat.size} bytes, the manifest says ${size} (uploaded only partly, or the manifest belongs to another build)`);
};

const yamlField = (text: string, key: string) => text.match(new RegExp(`^${key}:\\s*['"]?([^'"\\s]+)`, "m"))?.[1] ?? null;

const yamlEntries = (text: string) =>
    [...text.matchAll(/file:\s*['"]?([^,'"\s}]+)['"]?\s*(?:,|\n)\s*size:\s*(\d+)/g)].map(([, file, size]) => ({ file, size: Number(size) }));

const versionProblems = (version: string | null, channel: ReleaseChannel, declared: string | null, problems: string[]) => {
    if (!version) problems.push("no version");
    else if (!VERSION.test(version)) problems.push(`${version} isn't a version like 3.0.1`);
    else if (channel === "production" && version.includes("-")) problems.push(`${version} is a pre-release in the production channel, so production copies ignore it`);
    if ((declared ?? "production") !== channel) problems.push(`the manifest says channel ${declared}, but it sits in the ${channel} folder, so apps ignore it`);
};

function desktopFeed(root: string, folder: string, manifest: string, channel: ReleaseChannel, feed: string): ReleaseFeedStatus | null {
    const file = path.posix.join(folder, manifest);
    const text = read(root, file);
    if (text === null) return null;
    const problems: string[] = [];
    const version = yamlField(text, "version");
    versionProblems(version, channel, yamlField(text, "channel"), problems);
    const entries = yamlEntries(text);
    if (!entries.length) problems.push("no installers listed");
    for (const entry of entries) checkFile(path.join(root, folder), entry.file, entry.size, problems, "installer");
    return { feed, channel, manifest: file, version, build: yamlField(text, "build"), problems };
}

function androidFeed(root: string, folder: string, channel: ReleaseChannel): ReleaseFeedStatus | null {
    const file = path.posix.join(folder, "latest.json");
    const text = read(root, file);
    if (text === null) return null;
    const problems: string[] = [];
    let json: Record<string, unknown> = {};
    try {
        json = JSON.parse(text);
    } catch {
        problems.push("latest.json isn't valid JSON, so the app can't read it");
    }
    const version = typeof json.versionName === "string" ? json.versionName : null;
    versionProblems(version, channel, typeof json.channel === "string" ? json.channel : null, problems);
    if (!Number.isInteger(json.versionCode)) problems.push("no versionCode");
    if (typeof json.sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(json.sha256)) problems.push("no sha256, so the app refuses the update (make latest.json with the release tool instead of by hand)");
    if (typeof json.size !== "number") problems.push("no size, so the app refuses the update");
    if (!Array.isArray(json.certSha256) || !json.certSha256.length) problems.push("no certSha256: the app can't tell up front whether the APK is signed with the installed app's key");
    checkFile(path.join(root, folder), json.apk, json.size, problems, "APK");
    return { feed: "android", channel, manifest: file, version, build: Number.isInteger(json.versionCode) ? String(json.versionCode) : null, problems };
}

function iosFeed(root: string, folder: string, channel: ReleaseChannel): ReleaseFeedStatus | null {
    const file = path.posix.join(folder, "latest.json");
    const text = read(root, file);
    if (text === null) return null;
    const problems: string[] = [];
    let json: Record<string, unknown> = {};
    try {
        json = JSON.parse(text);
    } catch {
        problems.push("latest.json isn't valid JSON, so the app can't read it");
    }
    const version = typeof json.version === "string" ? json.version : null;
    versionProblems(version, channel, typeof json.channel === "string" ? json.channel : null, problems);
    checkFile(root, json.file, json.size, problems, "IPA");
    const source = read(root, path.posix.join(folder, "altstore.json"));
    if (source === null) problems.push("no altstore.json, so SideStore and AltStore don't see the update");
    else {
        try {
            const listed = (JSON.parse(source) as { apps?: { versions?: { version?: string }[] }[] }).apps?.[0]?.versions?.[0]?.version;
            if (listed !== version) problems.push(`altstore.json offers ${listed ?? "nothing"}, latest.json says ${version}`);
        } catch {
            problems.push("altstore.json isn't valid JSON");
        }
    }
    return { feed: "ios", channel, manifest: file, version, build: json.build === undefined ? null : String(json.build), problems };
}

export function checkReleaseFeeds(root: string) {
    const feeds: (ReleaseFeedStatus | null)[] = [];
    for (const channel of ["production", "developer"] as ReleaseChannel[]) {
        const desktop = channel === "developer" ? "developer" : ".";
        feeds.push(
            desktopFeed(root, desktop, "latest.yml", channel, "desktop"),
            desktopFeed(root, desktop, "latest-native.yml", channel, "desktop-native"),
            androidFeed(root, channel === "developer" ? "android/developer" : "android", channel),
            iosFeed(root, channel === "developer" ? "ios/developer" : "ios", channel),
        );
    }
    const stray = ["apk-info.json"].filter((name) => fs.existsSync(path.join(root, name)));
    return {
        feeds: feeds.filter((feed): feed is ReleaseFeedStatus => !!feed).map((feed) => ({ ...feed, manifest: feed.manifest.replace(/^\.\//, "") })),
        stray: stray.map((name) => `${name} at the top of the release folder isn't read by anything; the Android release tool writes android/latest.json`),
    };
}

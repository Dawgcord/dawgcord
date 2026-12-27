/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const express = require("express");
const { loadModule } = require("./helpers/route-harness.cjs");

async function server({ loadingSvg = null } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dawgcord-releases-"));
    for (const folder of ["win", "linux", "android", "ios"]) fs.mkdirSync(path.join(dir, folder));
    fs.writeFileSync(
        path.join(dir, "latest.yml"),
        "version: 3.0.1\nwindows:\n  x64:\n    file: win/DawgCord-3.0.1-setup.exe\n    size: 2\n  arm64:\n    file: win/DawgCord-3.0.1-arm64-setup.exe\n    size: 2\nmacos:\n  dmg:\n    file: macos/Missing.dmg\nlinux:\n  x64:\n    appimage:\n      file: linux/DawgCord-3.0.1.AppImage\n    tar:\n      file: linux/../../outside-releases.txt\n",
    );
    fs.writeFileSync(path.join(dir, "win", "latest.yml"), "version: 3.0.1\n");
    fs.writeFileSync(path.join(dir, "win", "DawgCord-3.0.1-setup.exe"), "MZ");
    fs.writeFileSync(path.join(dir, "win", "DawgCord-3.0.1-arm64-setup.exe"), "MZ");
    fs.writeFileSync(path.join(dir, "linux", "DawgCord-3.0.1.AppImage"), "ELF");
    fs.writeFileSync(path.join(dir, "linux", "dawgcord.flatpakrepo"), "[Flatpak Repo]\n");
    fs.writeFileSync(path.join(dir, "android", "latest.json"), '{"versionCode":2,"versionName":"3.1.0<script>","apk":"dawgcord-2.apk"}');
    fs.writeFileSync(path.join(dir, "android", "dawgcord-2.apk"), "PK");
    fs.writeFileSync(path.join(dir, "ios", "latest.json"), '{"version":"3.0.0","build":"1","ipa":"DawgCord-3.0.0.ipa"}');
    fs.writeFileSync(path.join(dir, "ios", "DawgCord-3.0.0.ipa"), "PK");
    fs.writeFileSync(path.join(dir, "ios", "altstore.json"), '{"name":"Dawgcord","apps":[]}');
    fs.writeFileSync(path.join(dir, ".secret"), "nope");
    fs.writeFileSync(path.join(os.tmpdir(), "outside-releases.txt"), "nope");
    const previous = process.env.RELEASES_DIR;
    process.env.RELEASES_DIR = dir;
    const releases = loadModule("src/util/util/Releases.ts", { "./Constants": { ASSETS_FOLDER: "/nonexistent" } }, { process });
    const route = loadModule(
        "src/api/routes_toplevel/download.ts",
        {
            express,
            "@spacebar/util": {
                ...releases,
                PUBLIC_ASSETS_FOLDER: path.join(__dirname, "..", "..", "assets", "public"),
                brandPage: (html) => html.replaceAll("__INSTANCE_NAME__", "Dawgcord").replaceAll("__INSTANCE_ICON__", ""),
                Config: { get: () => ({ client: { loadingSvg } }) },
            },
        },
        { process },
    );
    if (previous === undefined) delete process.env.RELEASES_DIR;
    else process.env.RELEASES_DIR = previous;
    const app = express();
    app.use("/download", route.default);
    const listener = await new Promise((resolve) => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const base = `http://127.0.0.1:${listener.address().port}/download`;
    return { base, close: () => new Promise((resolve) => listener.close(resolve)) };
}

test("update manifests are served uncached and installers as downloads", async () => {
    const { base, close } = await server();
    try {
        const manifest = await fetch(`${base}/win/latest.yml`);
        assert.equal(manifest.status, 200);
        assert.equal(manifest.headers.get("cache-control"), "no-cache");
        assert.match(manifest.headers.get("content-type"), /^text\/yaml/);
        assert.match(await manifest.text(), /^version: 3\.0\.1\n/);
        const installer = await fetch(`${base}/win/DawgCord-3.0.1-setup.exe`);
        assert.equal(installer.status, 200);
        assert.match(installer.headers.get("content-disposition"), /attachment; filename="DawgCord-3.0.1-setup.exe"/);
        assert.equal(installer.headers.get("x-content-type-options"), "nosniff");
        const apk = await fetch(`${base}/android/dawgcord-2.apk`);
        assert.equal(apk.headers.get("content-type"), "application/vnd.android.package-archive");
        const ipa = await fetch(`${base}/ios/DawgCord-3.0.0.ipa`);
        assert.match(ipa.headers.get("content-disposition"), /attachment; filename="DawgCord-3.0.0.ipa"/);
        const source = await fetch(`${base}/ios/altstore.json`);
        assert.equal(source.headers.get("cache-control"), "no-cache");
        assert.match(source.headers.get("content-type"), /^application\/json/);
        assert.equal(source.headers.get("content-disposition"), null);
        const ranged = await fetch(`${base}/android/dawgcord-2.apk`, { headers: { range: "bytes=1-1" } });
        assert.equal(ranged.status, 206);
        assert.equal(await ranged.text(), "K");
    } finally {
        await close();
    }
});

test("dotfiles, folders and paths outside the release folder are not served", async () => {
    const { base, close } = await server();
    try {
        for (const target of ["/.secret", "/win/", "/win", "/..%2Foutside-releases.txt", "/../outside-releases.txt", "/missing.yml"])
            assert.ok([403, 404].includes((await fetch(`${base}${target}`)).status), target);
    } finally {
        await close();
    }
});

test("the download page lists what is published and nothing else", async () => {
    const { base, close } = await server();
    try {
        const bare = await fetch(base, { redirect: "manual" });
        assert.equal(bare.status, 301);
        assert.match(bare.headers.get("location"), /\/download\/$/);
        const page = await fetch(`${base}/`);
        assert.equal(page.status, 200);
        assert.match(page.headers.get("content-type"), /^text\/html/);
        assert.match(page.headers.get("content-security-policy"), /default-src 'none'/);
        assert.match(page.headers.get("content-security-policy"), /script-src 'self'/);
        const html = await page.text();
        assert.match(html, /href="win\/DawgCord-3\.0\.1-setup\.exe" download/);
        assert.match(html, /href="win\/DawgCord-3\.0\.1-arm64-setup\.exe" download/);
        assert.match(html, /data-i18n="windowsX64">x64<\/span>/);
        assert.match(html, /data-i18n="windowsArm64">ARM64<\/span>/);
        assert.match(html, /href="linux\/DawgCord-3\.0\.1\.AppImage" download/);
        assert.match(html, /href="linux\/dawgcord\.flatpakrepo"/);
        assert.match(html, /href="android\/dawgcord-2\.apk" download/);
        assert.match(html, /<span data-i18n="version">Version<\/span> 3\.0\.1/);
        assert.match(html, /3\.1\.0&#60;script&#62;/);
        assert.match(html, /href="ios\/DawgCord-3\.0\.0\.ipa" download/);
        assert.match(html, /altstore:\/\/source\?url=http%3A%2F%2F127\.0\.0\.1%3A\d+%2Fdownload%2Fios%2Faltstore\.json/);
        assert.match(html, /sidestore:\/\/source\?url=/);
        assert.match(html, /data-i18n="altStore">AltStore<\/span>/);
        assert.match(html, /data-i18n="sideStore">SideStore<\/span>/);
        assert.match(html, /data-i18n="ipa">IPA<\/span>/);
        assert.match(html, /<details class="download-dropdown">/);
        assert.match(html, /data-i18n="chooseDownload">Choose download<\/span>/);
        assert.match(html, /<script src="\/assets\/download\.js\?v=20261031-build-6" defer><\/script>/);
        assert.doesNotMatch(html, /id="web"|data-i18n="openBrowser"|Missing|outside-releases|<script>|__[A-Z_]+__/);
        assert.match(html, /<article class="card" id="macos"><span class="os-icon">|<article class="card" id="macos">/);
        assert.match(html, /id="macos">.*?data-i18n="notYet"/s);
    } finally {
        await close();
    }
});

test("the big button offers the visitor's own platform", async () => {
    const { base, close } = await server();
    try {
        const as = async (ua) => (await fetch(`${base}/`, { headers: { "user-agent": ua } })).text();
        const windows = await as("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/141 Safari/537.36");
        assert.match(windows, /id="primary" href="win\/DawgCord-3\.0\.1-setup\.exe" download>/);
        assert.match(windows, /Download for Windows/);
        assert.match(windows, /<article class="card" id="windows" data-current>/);
        const android = await as("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/141 Mobile Safari/537.36");
        assert.match(android, /id="primary" href="android\/dawgcord-2\.apk" download>/);
        const linux = await as("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/141 Safari/537.36");
        assert.match(linux, /id="primary" href="linux\/DawgCord-3\.0\.1\.AppImage" download>/);
        const iphone = await as("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148");
        assert.match(iphone, /id="primary" href="\/docs\/install\/ios">/);
        const mac = await as("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Safari/605.1.15");
        assert.match(mac, /id="primary" href="\/app">/);
        const chromebook = await as("Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/141 Safari/537.36");
        assert.match(chromebook, /id="primary" href="\/app">/);
    } finally {
        await close();
    }
});

test("the instance's loading animation is served for the desktop app's loading screen", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>';
    const withSvg = await server({ loadingSvg: svg });
    try {
        const res = await fetch(`${withSvg.base}/loading.svg`);
        assert.equal(res.status, 200);
        assert.match(res.headers.get("content-type"), /^image\/svg\+xml/);
        assert.match(res.headers.get("content-security-policy"), /sandbox/);
        assert.equal(await res.text(), svg);
    } finally {
        await withSvg.close();
    }
    const without = await server();
    try {
        assert.equal((await fetch(`${without.base}/loading.svg`)).status, 404);
    } finally {
        await without.close();
    }
});

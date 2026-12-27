const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadModule } = require("./helpers/route-harness.cjs");

const { desktopManifestFiles, packageRelease, resolvePackage } = loadModule("src/util/util/Packages.ts", {});

function folder(files) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "dawgcord-pkgs-"));
    for (const [name, content] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
        fs.writeFileSync(path.join(root, name), content);
    }
    return root;
}

const electron = `# generated
version: 3.0.1
releaseDate: '2026-10-28T18:21:06.723Z'
windows:
  x64:
    file: win/DawgCord-3.0.1-setup.exe
    size: 5
    sha512: abc==
    sha256: aaaa
macos:
  universal:
    file: macos/DawgCord-3.0.1-mac.zip
    size: 5
  dmg:
    file: macos/DawgCord-3.0.1-mac.dmg
    size: 5
linux:
  x64:
    appimage:
      file: linux/DawgCord-3.0.1.AppImage
      size: 5
    deb:
      file: linux/DawgCord-3.0.1.deb
      size: 5
`;
const native = `version: 4.0.1
channel: production
build: 7
windows:
  x64: { file: win/Dawgcord-4.0.1-setup.exe, size: 3, sha512: x, sha256: bbbb }
linux:
  x64:
    deb: { file: linux/dawgcord_4.0.1_amd64.deb, size: 3, sha512: x, sha256: cccc }
`;

test("both manifest styles list every file under its platform and architecture", () => {
    const plain = (value) => JSON.parse(JSON.stringify(value));
    assert.deepEqual(
        plain(desktopManifestFiles(electron).map((f) => [f.platform, f.slot ?? "-", f.file])),
        [
            ["win32", "x64", "win/DawgCord-3.0.1-setup.exe"],
            ["darwin", "universal", "macos/DawgCord-3.0.1-mac.zip"],
            ["darwin", "-", "macos/DawgCord-3.0.1-mac.dmg"],
            ["linux", "x64", "linux/DawgCord-3.0.1.AppImage"],
            ["linux", "x64", "linux/DawgCord-3.0.1.deb"],
        ],
    );
    assert.deepEqual(
        plain(desktopManifestFiles(native).map((f) => [f.platform, f.slot, f.file, f.sha256])),
        [
            ["win32", "x64", "win/Dawgcord-4.0.1-setup.exe", "bbbb"],
            ["linux", "x64", "linux/dawgcord_4.0.1_amd64.deb", "cccc"],
        ],
    );
});

test("setup, other kinds, older versions and channels resolve to files that exist", () => {
    const root = folder({
        "latest.yml": electron,
        "win/DawgCord-3.0.1-setup.exe": "12345",
        "win/DawgCord-3.0.0-setup.exe": "1234",
        "macos/DawgCord-3.0.1-mac.dmg": "12345",
        "macos/DawgCord-3.0.1-mac.zip": "12345",
        "linux/DawgCord-3.0.1.AppImage": "12345",
        "latest-native.yml": native,
        "win/Dawgcord-4.0.1-setup.exe": "123",
        "developer/latest.yml": electron.replaceAll("3.0.1", "3.0.2-dev.4").replace("version: 3.0.2-dev.4", "version: 3.0.2-dev.4\nchannel: developer"),
        "developer/win/DawgCord-3.0.2-dev.4-setup.exe": "dev",
        "android/latest.json": JSON.stringify({ versionName: "3.0.1", versionCode: 3000199, apk: "DawgCord-3.0.1.apk", sha256: "dd" }),
        "android/DawgCord-3.0.1.apk": "apk",
        "ios/latest.json": JSON.stringify({ version: "3.0.2", build: "5", file: "ios/DawgCord-3.0.2.ipa" }),
        "ios/DawgCord-3.0.2.ipa": "ipa",
    });
    const stable = packageRelease(root, "desktop", "stable");
    assert.equal(stable.version, "3.0.1");
    assert.equal(resolvePackage(root, stable, "win32", "x64", "latest", "setup").file, "win/DawgCord-3.0.1-setup.exe");
    assert.equal(resolvePackage(root, stable, "darwin", "arm64", "latest", "setup").file, "macos/DawgCord-3.0.1-mac.dmg");
    assert.equal(resolvePackage(root, stable, "darwin", "universal", "latest", "zip").file, "macos/DawgCord-3.0.1-mac.zip");
    assert.equal(resolvePackage(root, stable, "linux", "x64", "latest", "setup").file, "linux/DawgCord-3.0.1.AppImage");
    assert.equal(resolvePackage(root, stable, "linux", "x64", "latest", "deb"), null, "listed but not uploaded");
    assert.equal(resolvePackage(root, stable, "win32", "x64", "3.0.0", "setup").file, "win/DawgCord-3.0.0-setup.exe");
    assert.equal(resolvePackage(root, stable, "win32", "x64", "2.9.0", "setup"), null);
    assert.equal(resolvePackage(root, stable, "win32", "x64", "3.0.2-dev.4", "setup"), null, "no developer version through stable");
    assert.equal(resolvePackage(root, stable, "win32", "arm64", "latest", "setup"), null);
    const developer = packageRelease(root, "desktop", "developer");
    assert.equal(developer.version, "3.0.2-dev.4");
    assert.equal(resolvePackage(root, developer, "win32", "x64", "latest", "setup").file, "developer/win/DawgCord-3.0.2-dev.4-setup.exe");
    assert.equal(resolvePackage(root, packageRelease(root, "native", "stable"), "win32", "x64", "latest", "setup").file, "win/Dawgcord-4.0.1-setup.exe");
    assert.equal(packageRelease(root, "native", "developer"), null);
    assert.equal(resolvePackage(root, packageRelease(root, "android", "stable"), "android", "universal", "latest", "apk").file, "android/DawgCord-3.0.1.apk");
    assert.equal(resolvePackage(root, packageRelease(root, "ios", "stable"), "ios", "universal", "latest", "setup").file, "ios/DawgCord-3.0.2.ipa");
});

test("a pre-release in the stable folder is never offered", () => {
    const root = folder({ "latest.yml": electron.replaceAll("3.0.1", "3.0.2-dev.1"), "win/DawgCord-3.0.2-dev.1-setup.exe": "x" });
    assert.equal(packageRelease(root, "desktop", "stable"), null);
});

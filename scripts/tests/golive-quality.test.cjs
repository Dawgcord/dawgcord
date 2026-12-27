const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

function plugin() {
    const module = { exports: {} };
    const source = ts.transpileModule(fs.readFileSync("client/plugins/fosscordGoLive/index.ts", "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    }).outputText;
    vm.runInNewContext(source, {
        module,
        exports: module.exports,
        require: (name) => (name === "@utils/types" ? { default: (value) => value, __esModule: true } : { FosscordAuthor: {} }),
    });
    return module.exports.default;
}

const DISCORD = "setDesktopInput=function(e,n){let r=e.stream.getVideoTracks()[0].getConstraints(),o={width:r.width?.max??1920,height:r.height?.max??1080,framerate:r.frameRate?.max??30,pixelCount:0};this.videoQualityManager.setGoliveQuality({encode:o,capture:o,bitrateMax:n})}";

function run(constraints, settings) {
    const self = plugin();
    const { match, replace } = self.patches[0].replacement;
    const regex = new RegExp(match.source.replaceAll("\\i", "[A-Za-z_$][\\w$]*"), match.flags);
    assert.match(DISCORD, regex);
    const patched = DISCORD.replace(regex, replace.replaceAll("$self", "self"));
    const applied = [];
    const track = { getConstraints: () => constraints, getSettings: () => settings, applyConstraints: (c) => (applied.push(c), Promise.resolve()) };
    const seen = [];
    const connection = { videoQualityManager: { setGoliveQuality: (q) => seen.push(JSON.parse(JSON.stringify(q.encode))) }, videoStreamParameters: [{ quality: 100 }] };
    new (new Function("self", `return class { ${patched} }`)(self))().setDesktopInput.call(connection, { stream: { getVideoTracks: () => [track] } }, 4000000);
    return { quality: seen[0], applied: JSON.parse(JSON.stringify(applied)), parameters: JSON.parse(JSON.stringify(connection.videoStreamParameters)) };
}

test("go live uses the picked resolution and frame rate, not 1080p 30", () => {
    const { quality, applied, parameters } = run({ height: 720, frameRate: 60 }, { width: 1920, height: 1080, frameRate: 30 });
    assert.deepEqual(quality, { width: 1280, height: 720, framerate: 60, pixelCount: 1280 * 720 });
    assert.deepEqual(applied[0], { height: { max: 720 }, width: { max: 1280 }, frameRate: { max: 60 } });
    assert.deepEqual(parameters[0].maxResolution, { type: "fixed", width: 1280, height: 720 });
    assert.equal(parameters[0].maxFrameRate, 60);
});

test("ideal and max constraints count too, and a track without any keeps its own size", () => {
    assert.equal(run({ height: { ideal: 480 }, frameRate: { max: 15 } }, { width: 2560, height: 1080 }).quality.width, 1138);
    const own = run({}, { width: 1600, height: 900, frameRate: 30 }).quality;
    assert.deepEqual(own, { width: 1600, height: 900, framerate: 30, pixelCount: 1600 * 900 });
});

test("the web picker passes ideal and max constraints, so the client never falls back to 1080p 30", () => {
    const patch = fs.readFileSync("client/equicord-patches/web-screen-share-without-display-media.patch", "utf8");
    assert.match(patch, /^\+\s+frameRate: \{ ideal: frameRate, max: frameRate \},$/m);
    assert.match(patch, /^\+\s+height: \{ ideal: height, max: height \},$/m);
});

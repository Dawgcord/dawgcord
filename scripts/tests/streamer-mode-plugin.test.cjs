const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

function load(store) {
    const module = { exports: {} };
    const dispatched = [];
    const FluxDispatcher = {
        dispatch(action) {
            dispatched.push(action);
            if (action.type === "STREAMER_MODE_UPDATE") store.enabled = action.value;
        },
    };
    let listener = null;
    const window = { DawgcordDesktop: { isDesktop: true, onStreamerTools: (l) => (listener = l) } };
    const source = ts.transpileModule(fs.readFileSync("client/plugins/fosscordStreamerMode/index.ts", "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    }).outputText;
    vm.runInNewContext(source, {
        module,
        exports: module.exports,
        window,
        require: (name) =>
            name === "@utils/types" ? { default: (value) => value, __esModule: true } : name === "@webpack/common" ? { FluxDispatcher, StreamerModeStore: store } : { FosscordAuthor: {} },
    });
    const plugin = module.exports.default;
    plugin.start();
    return { plugin, dispatched, tools: (count) => listener({ count, names: [] }), store };
}

test("streamer mode turns on with obs and off when it closes", () => {
    const { tools, store, dispatched } = load({ enabled: false });
    tools(0);
    assert.equal(dispatched.length, 0);
    tools(1);
    assert.equal(store.enabled, true);
    assert.deepEqual(JSON.parse(JSON.stringify(dispatched[0])), { type: "RUNNING_STREAMER_TOOLS_CHANGE", count: 1 });
    tools(2);
    tools(0);
    assert.equal(store.enabled, false);
});

test("it leaves streamer mode alone when the person turned it on, or turned automatic off", () => {
    const manual = load({ enabled: true });
    manual.tools(1);
    manual.tools(0);
    assert.equal(manual.store.enabled, true);
    const off = load({ enabled: false, autoToggle: false });
    off.tools(1);
    assert.equal(off.store.enabled, false);
});

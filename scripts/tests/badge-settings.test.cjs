const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const compile = (file, imports) => {
    const compiled = { exports: {} };
    vm.runInNewContext(
        ts.transpileModule(fs.readFileSync(file, "utf8"), {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        }).outputText,
        {
            exports: compiled.exports,
            module: compiled,
            Set,
            Map,
            Number,
            Array,
            require(name) {
                if (!(name in imports)) throw Error(name);
                return imports[name];
            },
        },
    );
    return compiled.exports;
};

const pride = compile("src/api/util/utility/prideBadges.ts", {});
const { arrangeBadges, badgeSettings, isHideable, mergeBadgeSettings } = compile("src/api/util/utility/badgeSettings.ts", {
    "@spacebar/util": { FieldErrors: (fields) => new Error(Object.keys(fields).join(",")) },
    "./prideBadges": pride,
    "./staffBadge": { STAFF_BADGE_ID: "1" },
});

const badge = (id) => ({ id, description: id, icon: id });
const ids = (badges) => Array.from(badges, (item) => item.id);
// values built inside the vm carry another realm's prototypes, so compare them as plain data
const plain = (value) => JSON.parse(JSON.stringify(value));
const flag = pride.prideBadges(["transgender"])[0];

test("badges keep their default order until the user sets one", () => {
    const { visible, hidden } = arrangeBadges([badge("a"), badge("b"), badge("c")], { display_order: [], hidden_badges: [] });
    assert.deepEqual(ids(visible), ["a", "b", "c"]);
    assert.deepEqual(ids(hidden), []);
});

test("the user's order wins, and badges they never placed follow in their default order", () => {
    const { visible } = arrangeBadges([badge("a"), badge("b"), badge("c"), badge("d")], { display_order: ["c", "a"], hidden_badges: [] });
    assert.deepEqual(ids(visible), ["c", "a", "b", "d"]);
});

test("hidden badges leave the visible list and come back as hidden", () => {
    const { visible, hidden } = arrangeBadges([badge("a"), badge("b"), badge("c")], { display_order: ["c", "b", "a"], hidden_badges: ["b"] });
    assert.deepEqual(ids(visible), ["c", "a"]);
    assert.deepEqual(ids(hidden), ["b"]);
});

test("visible staff badges stay first, but staff badges can be hidden", () => {
    const badges = [badge("a"), badge("1"), badge("staff-role-9")];
    const initial = arrangeBadges(badges, { display_order: ["a"], hidden_badges: [] });
    assert.deepEqual(ids(initial.visible), ["1", "staff-role-9", "a"]);
    assert.deepEqual(ids(initial.hidden), []);

    const hiddenResult = arrangeBadges(badges, {
        display_order: ["a"],
        hidden_badges: ["1", "staff-role-9", "a"],
    });
    assert.deepEqual(ids(hiddenResult.visible), []);
    assert.deepEqual(ids(hiddenResult.hidden), ["1", "staff-role-9", "a"]);

    const saved = mergeBadgeSettings(
        { display_order: [], hidden_badges: [] },
        badges,
        { hidden_badges: ["1", "staff-role-9", "a"] },
    );
    assert.deepEqual(plain(saved.hidden_badges), ["1", "staff-role-9", "a"]);
});

test("pride flags can be moved but never hidden", () => {
    assert.equal(isHideable(flag), false);
    assert.equal(isHideable(badge("a")), true);
    const { visible, hidden } = arrangeBadges([badge("a"), flag], { display_order: [flag.id, "a"], hidden_badges: [flag.id] });
    assert.deepEqual(ids(visible), [flag.id, "a"]);
    assert.deepEqual(ids(hidden), []);
    const saved = mergeBadgeSettings({ display_order: [], hidden_badges: [] }, [badge("a"), flag], { hidden_badges: [flag.id, "a"] });
    assert.deepEqual(plain(saved.hidden_badges), ["a"]);
});

test("saving keeps only owned badges, dedupes, and leaves untouched fields alone", () => {
    const owned = [badge("a"), badge("b"), badge("1")];
    const current = { display_order: ["b", "a"], hidden_badges: ["a"] };
    assert.deepEqual(plain(mergeBadgeSettings(current, owned, { display_order: ["a", "zzz", "a", "1", 22, "b"] })), { display_order: ["a", "b"], hidden_badges: ["a"] });
    assert.deepEqual(plain(mergeBadgeSettings(current, owned, { hidden_badges: [] })), { display_order: ["b", "a"], hidden_badges: [] });
    assert.deepEqual(plain(mergeBadgeSettings(current, owned, {})), current);
});

test("saving rejects lists that are too long or hold something other than badge ids", () => {
    const owned = [badge("a")];
    const current = { display_order: [], hidden_badges: [] };
    assert.throws(() => mergeBadgeSettings(current, owned, { display_order: "a" }), /display_order/);
    assert.throws(() => mergeBadgeSettings(current, owned, { hidden_badges: [{ id: "a" }] }), /hidden_badges/);
    assert.throws(() => mergeBadgeSettings(current, owned, { hidden_badges: ["a b"] }), /hidden_badges/);
    assert.throws(() => mergeBadgeSettings(current, owned, { display_order: Array.from({ length: 257 }, (_, i) => `b${i}`) }), /display_order/);
});

test("settings come from the account preferences and default to empty", () => {
    assert.deepEqual(plain(badgeSettings({ account_preferences: null })), { display_order: [], hidden_badges: [] });
    assert.deepEqual(plain(badgeSettings({ account_preferences: { badge_settings: { display_order: ["a"] } } })), { display_order: ["a"], hidden_badges: [] });
});

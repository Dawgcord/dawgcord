/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const Ajv = require("ajv");
const addFormats = require("ajv-formats");

function validator() {
    const schemas = JSON.parse(fs.readFileSync("assets/schemas.json", "utf8").replaceAll("#/definitions/", ""));
    const ajv = new Ajv({ allErrors: true, parseDate: true, allowDate: true, coerceTypes: true, strict: false, allowUnionTypes: true });
    addFormats(ajv);
    for (const [name, schema] of Object.entries(schemas)) ajv.addSchema(schema, name);
    return ajv;
}

function handlers() {
    const stub = new Proxy({}, { get: () => function () {} });
    const imports = {
        express: { Router: () => stub },
        typeorm: { In: (v) => v, IsNull: () => null },
        "@spacebar/api/middlewares": { route: () => () => {} },
        "@spacebar/database": stub,
        "@spacebar/schemas": { ApplicationCommandType: { CHAT_INPUT: 1, USER: 2, MESSAGE: 3, PRIMARY_ENTRY_POINT: 4 } },
        "@spacebar/util": stub,
    };
    const module = { exports: {} };
    const source = fs.readFileSync("src/api/util/handlers/ApplicationCommands.ts", "utf8");
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, {
        module,
        exports: module.exports,
        BigInt,
        require: (name) => imports[name],
    });
    return module.exports;
}

test("a bulk overwrite that sends null keeps null instead of an empty permission string", () => {
    const ajv = validator();
    const body = [
        { name: "ping", description: "Ping", default_member_permissions: null },
        { name: "ban", description: "Ban", default_member_permissions: "4" },
        { name: "help", description: "Help" },
    ];
    assert.equal(ajv.validate("BulkApplicationCommandCreateSchema", body), true);
    assert.deepEqual(
        body.map((c) => c.default_member_permissions),
        [null, "4", undefined],
    );
});

test("commands saved with an empty permission string are served as open to everyone", () => {
    const { serializeCommand, commandMemberPermissions } = handlers();
    assert.equal(commandMemberPermissions(""), null);
    assert.equal(commandMemberPermissions(null), null);
    assert.equal(commandMemberPermissions(undefined), null);
    assert.equal(commandMemberPermissions("0"), "0");
    assert.equal(commandMemberPermissions("8"), "8");
    const base = { id: "1", application_id: "2", version: "3", type: 1, name: "ping", description: "Ping", options: [] };
    assert.equal(serializeCommand({ ...base, default_member_permissions: "" }).default_member_permissions, null);
    assert.equal(serializeCommand({ ...base, default_member_permissions: "32" }).default_member_permissions, "32");
});

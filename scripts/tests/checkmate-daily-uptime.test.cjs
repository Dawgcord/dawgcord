const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../../src/api/util/utility/checkmateStatus.ts"), "utf8");
const loadedModule = { exports: {} };
vm.runInNewContext(
    ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText,
    {
        module: loadedModule,
        exports: loadedModule.exports,
        require: (id) => {
            if (id === "@spacebar/util") {
                return {
                    Config: {
                        get: () => ({ general: { instanceId: "instance", instanceName: "Dawgcord", frontPage: "https://dawgcord.lol" } }),
                    },
                };
            }
            throw new Error(`Unexpected dependency ${id}`);
        },
        Date,
        console,
        process: { env: {} },
    },
);

const { mapCheckmateStatusPagePayload } = loadedModule.exports;
const now = new Date("2026-10-31T12:00:00.000Z");
const summary = mapCheckmateStatusPagePayload(
    {
        success: true,
        data: {
            statusPage: { companyName: "Dawgcord", timezone: "UTC", updatedAt: "2026-10-31T12:00:00.000Z" },
            monitors: [
                {
                    id: "api",
                    name: "API",
                    type: "http",
                    status: "up",
                    uptimePercentage: 98.9,
                    recentChecks: [{ status: true, createdAt: "2026-10-31T11:59:00.000Z" }],
                    dailyChecks: [
                        { date: "2026-10-31", totalChecks: 880, upChecks: 870, downChecks: 10 },
                        { date: "2026-10-30", totalChecks: 292, upChecks: 290, downChecks: 2 },
                        { date: "2026-10-29", totalChecks: 20, upChecks: 18, downChecks: 2 },
                        { date: "2026-10-28", totalChecks: 10, upChecks: 0, downChecks: 10 },
                    ],
                },
            ],
        },
    },
    now,
);
const days = new Map(summary.components[0].uptime_days.map((day) => [day.date, day]));

test("a few failed probes do not mark a healthy day as degraded", () => {
    assert.equal(days.get("2026-10-31").indicator, "none"); // 870 / 880 = 98.86%
    assert.equal(days.get("2026-10-30").indicator, "none"); // 290 / 292 = 99.32%
});

test("a day below the working threshold remains degraded", () => {
    assert.equal(days.get("2026-10-29").indicator, "major"); // 18 / 20 = 90%
});

test("a day with no successful probes is down", () => {
    assert.equal(days.get("2026-10-28").indicator, "critical");
});

test("days without any checks stay unclassified", () => {
    assert.equal(days.get("2026-10-27").indicator, null);
    assert.equal(days.get("2026-10-27").total_checks, 0);
});

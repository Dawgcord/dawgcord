/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const reporter = fs.readFileSync("assets/client_patches/90-web-app-error-reporter.js", "utf8");
const activityClient = fs.readFileSync("assets/activities/_shared/room.js", "utf8");
const activityServer = fs.readFileSync("src/api/activities/whiteboard.ts", "utf8");
const activitySession = fs.readFileSync("src/api/activities/session.ts", "utf8");
const activityRegistry = fs.readFileSync("src/api/activities/index.ts", "utf8");
const clientBuilder = fs.readFileSync("src/bundle/TestClient.ts", "utf8");

test("web patch reports uncaught errors, rejected promises, console errors, and WebRTC failures", () => {
    assert.match(reporter, /platform: desktop \? "desktop" : "web"/);
    assert.match(reporter, /window\.DawgcordDesktop/);
    assert.match(reporter, /window\.addEventListener\("error"/);
    assert.match(reporter, /window\.addEventListener\("unhandledrejection"/);
    assert.match(reporter, /console\[method\]\s*=\s*function/);
    assert.match(reporter, /WebRTC peer connection failed/);
    assert.match(reporter, /fetch\(reportUrl/);
    assert.match(reporter, /\[redacted-token\]/);
    assert.match(reporter, /window\.DiscordSentry = \{/);
    assert.match(reporter, /captureException\(error\)/);
    assert.match(clientBuilder, /WEB_ERROR_REPORTER/);
    assert.match(clientBuilder, /\$\{env\}\\n\$\{errorReporter\}\\n\$\{vencord\}\\n\$\{patches\}/);
});

test("Activity errors and failed requests are recorded in the Web app-errors feed", () => {
    assert.match(activityClient, /diagnose\("Event stream closed"/);
    assert.ok(activityClient.includes("Request ${path} failed with HTTP ${response.status}"));
    assert.match(activityServer, /api\.post\("\/instances\/:instance_id\/diagnostics"/);
    assert.match(activitySession, /saveAppError\(/);
    assert.match(activitySession, /platform:\s*"web"/);
});

test("Whiteboard registration repairs a stale or hidden existing activity", () => {
    assert.match(activityRegistry, /on_shelf:\s*true/);
    assert.match(activityRegistry, /activity\.url_mappings/);
    assert.match(activityRegistry, /existing\.contexts/);
});

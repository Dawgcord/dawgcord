/* SPDX-License-Identifier: AGPL-3.0-only */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { Readable } = require("node:stream");
const { EventEmitter } = require("node:events");
const sharp = require("sharp");

function load(file, imports = {}, env = {}, extra = {}) {
    const module = { exports: {} };
    vm.runInNewContext(
        ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } })
            .outputText,
        {
            module,
            exports: module.exports,
            Buffer,
            Date,
            Error,
            AbortSignal,
            fetch,
            Set,
            console: { warn() {}, error() {} },
            process: { env },
            setInterval,
            clearInterval,
            setTimeout,
            clearTimeout,
            require: (name) => (name in imports ? imports[name] : require(name)),
            ...extra,
        },
    );
    return module.exports;
}
const valid = { flagged: true, categories: ["hate"], confidence: 0.9, language: "hu", reason: "Targeted ethnic hatred" };
const providerFile = "src/api/util/utility/aiModerationProvider.ts";
const policy = load("src/api/util/utility/aiModerationPolicy.ts");
function settingsStub({ exempt = null, names = [], guildEnabled = true, settings = policy.DEFAULT_AI_SETTINGS } = {}) {
    const calls = { exemption: [], names: [] };
    return {
        calls,
        module: {
            getAiSettings: async () => settings,
            guildScanEnabled: async () => guildEnabled,
            exemptionFor: async (author, guild) => (calls.exemption.push([author, guild]), exempt),
            memberNamesIn: async (guild, text) => (calls.names.push([guild, text]), names),
        },
    };
}

test("Groq receives Hungarian text, multilingual policy, JSON mode and image bytes without credentials in its URL", async () => {
    const api = load(providerFile, {}, { AI_MODERATION_ENABLED: "true", AI_MODERATION_PROVIDER: "groq", GROQ_API_KEY: "test-key", AI_MODERATION_GROQ_MODEL: "vision-model" });
    let call;
    const result = await api.classifyModeration("Magyar üzenet: ékezetek és fenyegetés", [{ mime: "image/png", data: "AA==" }], async (url, options) => {
        call = { url, options, body: JSON.parse(options.body) };
        return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(valid) } }] }) };
    });
    assert.equal(result.language, "hu");
    assert.equal(call.options.headers.Authorization, "Bearer test-key");
    assert.equal(call.body.model, "vision-model");
    assert.equal(call.body.response_format.type, "json_object");
    assert.match(call.body.messages[0].content, /Hungarian.*English/);
    assert.match(call.body.messages[0].content, /Never flag a URL, invite, domain name/);
    assert.match(call.body.messages[0].content, /representative video frames/);
    assert.match(call.body.messages[1].content[0].text, /ékezetek/);
    assert.equal(call.body.messages[1].content[1].image_url.url, "data:image/png;base64,AA==");
    assert.equal(call.url.includes("test-key"), false);
});

test("trusted Dawgcord invite links alone cannot become phishing or illegal-activity flags", () => {
    const api = load(
        "src/api/util/utility/aiModeration.ts",
        {
            "@spacebar/database": {},
            "@spacebar/util/util/ProcessLifecycle": { ProcessLifecycle: {} },
            "@spacebar/util/util/MessageFlags": { MessageFlags: { FLAGS: { EPHEMERAL: 64 } } },
            "./aiModerationPolicy": policy,
            "./aiModerationSettings": settingsStub().module,
            "./aiModerationProvider": {},
        },
        { AI_MODERATION_TRUSTED_DOMAINS: "dawgcord.lol,invite.dawgcord.lol" },
        { URL },
    );
    const flagged = { flagged: true, categories: ["scam", "illegal_activity"], confidence: 0.99, language: "en", reason: "Suspicious link" };
    const corrected = api.suppressTrustedLinkOnlyFalsePositive("https://invite.dawgcord.lol/QQMuwY", flagged);
    assert.equal(corrected.flagged, false);
    assert.deepEqual(Array.from(corrected.categories), []);
    assert.match(corrected.reason, /trusted Dawgcord invite/);
    assert.equal(api.suppressTrustedLinkOnlyFalsePositive("Join now https://invite.dawgcord.lol/QQMuwY", flagged).flagged, true);
    assert.equal(api.suppressTrustedLinkOnlyFalsePositive("https://example.invalid/login", flagged).flagged, true);
});

test("Gemini switches keys, request shape and image encoding and treats provider safety blocks as human review", async () => {
    const api = load(providerFile, {}, { AI_MODERATION_ENABLED: "true", AI_MODERATION_PROVIDER: "gemini", GEMINI_API_KEY: "gemini-test", GROQ_API_KEY: "unused" });
    let request;
    const result = await api.classifyModeration("Szia", [{ mime: "image/png", data: "AA==" }], async (url, options) => {
        request = { url, options, body: JSON.parse(options.body) };
        return { ok: true, json: async () => ({ candidates: [{ finishReason: "SAFETY" }] }) };
    });
    assert.equal(request.options.headers["x-goog-api-key"], "gemini-test");
    assert.match(request.url, /gemini-3\.8-flash/);
    assert.equal(request.options.headers.Authorization, undefined);
    assert.equal(request.body.contents[0].parts[1].inlineData.data, "AA==");
    assert.equal(request.body.generationConfig.responseMimeType, "application/json");
    assert.equal(result.flagged, true);
    assert.equal(result.categories[0], "provider_block");
    assert.equal(result.confidence, 0);
});

test("invalid, inconsistent, empty and rate-limited AI output cannot be marked as clean", async () => {
    const api = load(providerFile, {}, { AI_MODERATION_ENABLED: "true", GROQ_API_KEY: "test" });
    for (const value of [
        { ...valid, confidence: 2 },
        { ...valid, categories: [] },
        { ...valid, flagged: false },
        { ...valid, categories: ["unknown"] },
        { ...valid, reason: "" },
    ])
        assert.throws(() => api.parseModerationVerdict(JSON.stringify(value)), /INVALID_AI_RESPONSE/);
    await assert.rejects(
        api.classifyModeration("text", [], async () => ({ ok: false, status: 429 })),
        /AI_HTTP_429/,
    );
    await assert.rejects(
        api.classifyModeration("text", [], async () => ({ ok: true, json: async () => ({}) })),
        /AI_EMPTY_RESPONSE/,
    );
    assert.equal(
        api.parseModerationVerdict(JSON.stringify({ flagged: false, categories: [], confidence: 1, language: "hu", reason: "Ordinary swearing, no target" })).flagged,
        false,
    );
});

function workerHarness({ verdict = valid, fail = false, attachments = [], image, mediaTool = false, exempt = null, names = [], guildEnabled = true, settings, content = "Magyar üzenet" } = {}) {
    const stub = settingsStub({ exempt, names, guildEnabled, settings });
    const writes = [],
        reports = [],
        inserts = [],
        classifications = [];
    const job = {
        id: "a".repeat(64),
        message_id: "100",
        guild_id: "200",
        channel_id: "300",
        author_id: "400",
        state: "running",
        attempts: 3,
        snapshot: { content, attachments },
    };
    const manager = {
        exists: async () => false,
        findOne: async () => job,
        save: async (value) => {
            if (value.type) reports.push(value);
            return { ...value, id: value.id ?? "500" };
        },
        createQueryBuilder() {
            return {
                insert() {
                    return this;
                },
                into() {
                    return this;
                },
                values(value) {
                    inserts.push(value);
                    return this;
                },
                orIgnore() {
                    return this;
                },
                execute: async () => {},
            };
        },
    };
    let claimed = false;
    const database = {
        manager,
        transaction: async (fn) => fn(manager),
        query: async (sql) => {
            if (sql.includes("WITH due") && !claimed) {
                claimed = true;
                return [job];
            }
            return [];
        },
    };
    const lifecycle = { shutdownRequested: false, eventEmitter: new EventEmitter() };
    const api = load("src/api/util/utility/aiModeration.ts", {
        "@spacebar/database": {
            getDatabase: () => database,
            AiModerationJob: { update: async (where, data) => writes.push({ where, data }) },
            Report: { create: (props) => props },
            Message: { findOne: async () => ({ id: job.message_id }) },
            Attachment: { findOne: async () => ({ id: "123", size: image?.length ?? 1, filename: attachments[0]?.filename ?? "image.png" }) },
        },
        "@spacebar/util/util/ProcessLifecycle": { ProcessLifecycle: lifecycle },
        "@spacebar/util/util/MessageFlags": { MessageFlags: { FLAGS: { EPHEMERAL: 64 } } },
        "./aiModerationPolicy": policy,
        "./aiModerationSettings": stub.module,
        "./aiModerationProvider": {
            aiModerationConfig: () => ({ configured: true, provider: "groq", model: "fixture" }),
            classifyModeration: async (text, images) => {
                classifications.push({ text, images });
                if (fail) throw Error("AI_HTTP_429");
                return { ...verdict, categories: [...verdict.categories] };
            },
        },
        "../../../cdn/util/Storage": { storage: { openRead: async () => ({ size: image.length, stream: Readable.from([image]) }) } },
        ...(mediaTool ? {
            "node:child_process": {
                spawn: (command, args, options) => {
                    const child = new EventEmitter();
                    child.stdin = new EventEmitter();
                    child.stdout = new EventEmitter();
                    child.kill = () => child.emit("close", -9);
                    const answer = () => {
                        child.stdout.emit("data", command === "ffprobe" ? Buffer.from("8.0\n") : image);
                        child.emit("close", 0);
                    };
                    child.stdin.end = answer;
                    if (options?.stdio?.[0] === "ignore") setImmediate(answer);
                    return child;
                },
            },
        } : {}),
    });
    return { api, job, writes, reports, inserts, classifications, lifecycle, stub };
}

test("private and encrypted content is never queued; edited content produces a distinct durable revision", async () => {
    const h = workerHarness();
    const base = { id: "100", channel_id: "300", guild_id: "200", author_id: "400", content: "Szia", attachments: [], timestamp: new Date() };
    await h.api.enqueueAiModeration({ ...base, guild_id: null });
    await h.api.enqueueAiModeration({ ...base, encrypted: { ciphertext: "secret" } });
    await h.api.enqueueAiModeration({ ...base, flags: 64 });
    assert.equal(h.inserts.length, 0);
    await h.api.enqueueAiModeration(base);
    await h.api.enqueueAiModeration({ ...base, content: "Edited" });
    assert.equal(h.inserts.length, 2);
    assert.notEqual(h.inserts[0].id, h.inserts[1].id);
    assert.equal(h.inserts[0].snapshot.content, "Szia");
});

test("AI flags become open evidence reports without deleting messages; clean jobs discard snapshots", async () => {
    const flagged = workerHarness();
    await flagged.api.runAiModerationBatch();
    assert.equal(flagged.reports.length, 1);
    assert.equal(flagged.reports[0].type, "ai_message");
    assert.equal(flagged.reports[0].snapshot.content, "Magyar üzenet");
    assert.equal(flagged.reports[0].elements.language, "hu");
    assert.equal(flagged.job.state, "complete");
    assert.equal(Object.keys(flagged.job.snapshot).length, 0);
    const clean = workerHarness({ verdict: { flagged: false, categories: [], confidence: 1, language: "hu", reason: "Clean" } });
    await clean.api.runAiModerationBatch();
    assert.equal(clean.reports.length, 0);
    assert.equal(clean.job.state, "complete");
});

test("provider outage retains evidence and records a retryable failure, without a false clean verdict", async () => {
    const h = workerHarness({ fail: true });
    await h.api.runAiModerationBatch();
    assert.equal(h.reports.length, 0);
    assert.equal(h.writes[0].data.state, "failed");
    assert.equal(h.writes[0].data.error_code, "AI_HTTP_429");
    assert.equal(h.job.snapshot.content, "Magyar üzenet");
    h.job.attempts = 1;
    const retry = workerHarness({ fail: true });
    retry.job.attempts = 1;
    await retry.api.runAiModerationBatch();
    assert.equal(retry.writes[0].data.state, "pending");
});

test("images are loaded only from owned attachment storage and converted to bounded provider input", async () => {
    const image = await sharp({ create: { width: 10, height: 10, channels: 3, background: "red" } })
        .png()
        .toBuffer();
    const h = workerHarness({ image, attachments: [{ id: "123", filename: "image.png", url: "http://127.0.0.1/internal", content_type: "image/png" }] });
    await h.api.runAiModerationBatch();
    assert.equal(h.classifications[0].images.length, 1);
    assert.equal(h.classifications[0].images[0].mime, "image/png");
    assert.equal(h.reports[0].elements.images_scanned, "1");
});

test("server video attachments are sampled into bounded vision frames instead of always being marked unscanned", async () => {
    const frame = await sharp({ create: { width: 12, height: 12, channels: 3, background: "blue" } }).png().toBuffer();
    const h = workerHarness({
        image: frame,
        mediaTool: true,
        verdict: { flagged: false, categories: [], confidence: 1, language: "en", reason: "Clean sampled frames" },
        attachments: [{ id: "123", filename: "clip.mp4", content_type: "video/mp4" }],
    });
    await h.api.runAiModerationBatch();
    assert.equal(h.classifications[0].images.length, 3);
    assert.equal(h.reports.length, 0);
    assert.equal(h.job.state, "complete");
});

test("unsupported media goes to manual review even when the text is clean", async () => {
    const h = workerHarness({
        verdict: { flagged: false, categories: [], confidence: 1, language: "hu", reason: "Clean text" },
        attachments: [{ id: "123", filename: "document.pdf", content_type: "application/pdf" }],
    });
    await h.api.runAiModerationBatch();
    assert.equal(h.reports[0].elements.categories[0], "unscanned_media");
    assert.equal(h.reports[0].elements.unscanned_media, "1");
});

test("staff, bots and listed accounts are never queued or scanned, even if they became staff after queueing", async () => {
    const queued = workerHarness({ exempt: "staff" });
    await queued.api.enqueueAiModeration({ id: "100", channel_id: "300", guild_id: "200", author_id: "400", content: "Szia", attachments: [], timestamp: new Date() });
    assert.equal(queued.inserts.length, 0);
    const late = workerHarness({ exempt: "staff" });
    await late.api.runAiModerationBatch();
    assert.equal(late.classifications.length, 0);
    assert.equal(late.reports.length, 0);
    assert.equal(late.writes[0].data.state, "complete");
});

test("a server switched off is not scanned, queued or already waiting", async () => {
    const off = workerHarness({ guildEnabled: false });
    await off.api.enqueueAiModeration({ id: "100", channel_id: "300", guild_id: "200", author_id: "400", content: "Szia", attachments: [], timestamp: new Date() });
    assert.equal(off.inserts.length, 0);
    await off.api.runAiModerationBatch();
    assert.equal(off.classifications.length, 0);
});

test("member names reach the classifier as [name], and the report keeps the real text", async () => {
    const h = workerHarness({ content: "greta x blackhu", names: ["blackhu"], verdict: { flagged: false, categories: [], confidence: 1, language: "en", reason: "Names" } });
    await h.api.runAiModerationBatch();
    assert.equal(JSON.parse(h.classifications[0].text).content, "greta x [name]");
    const flagged = workerHarness({ content: "greta x blackhu", names: ["blackhu"] });
    await flagged.api.runAiModerationBatch();
    assert.equal(flagged.reports[0].snapshot.content, "greta x blackhu");
});

test("safe words staff added are hidden too, and a low-confidence flag is not a report", async () => {
    const settings = policy.normalizeSettings({ safeTerms: ["Blackhu"] });
    const h = workerHarness({ content: "hi blackhu", settings, verdict: { ...valid, categories: ["hate"], confidence: 0.5 } });
    await h.api.runAiModerationBatch();
    assert.equal(JSON.parse(h.classifications[0].text).content, "hi [name]");
    assert.equal(h.reports.length, 0);
    assert.equal(h.job.state, "complete");
});

test("masking only hides whole names, never fragments of other words", () => {
    assert.equal(policy.maskNames("greta x blackhu", ["blackhu"]).text, "greta x [name]");
    assert.equal(policy.maskNames("Blackhu, hello", ["blackhu"]).text, "[name], hello");
    assert.equal(policy.maskNames("blackhumor is fun", ["blackhu"]).text, "blackhumor is fun");
    assert.equal(policy.maskNames("x black hu y", ["black hu"]).text, "x [name] y");
    assert.equal(policy.maskNames("ab is short", ["ab"]).text, "ab is short");
});

test("confidence thresholds drop weak flags per category but never the pipeline's own review flags", () => {
    const settings = policy.DEFAULT_AI_SETTINGS;
    const weak = policy.applyThresholds({ flagged: true, categories: ["hate"], confidence: 0.7, language: "en", reason: "x" }, settings);
    assert.equal(weak.flagged, false);
    assert.equal(policy.applyThresholds({ flagged: true, categories: ["hate"], confidence: 0.9, language: "en", reason: "x" }, settings).flagged, true);
    assert.equal(policy.applyThresholds({ flagged: true, categories: ["threat"], confidence: 0.65, language: "en", reason: "x" }, settings).flagged, true);
    const block = { flagged: true, categories: ["provider_block"], confidence: 0, language: "und", reason: "x" };
    assert.equal(policy.applyThresholds(block, settings).flagged, true);
    const mixed = policy.applyThresholds({ flagged: true, categories: ["hate", "threat"], confidence: 0.7, language: "en", reason: "x" }, settings);
    assert.deepEqual(Array.from(mixed.categories), ["threat"]);
});

test("settings from the admin API are validated and fall back to safe defaults", () => {
    const s = policy.normalizeSettings({ exemptStaff: "yes", minConfidence: 7, exemptUserIds: ["12", "abc", 5], safeTerms: ["  Greta  x ", "a", "ok"], categoryConfidence: { hate: 2, provider_block: 0 } });
    assert.equal(s.exemptStaff, true);
    assert.equal(s.minConfidence, 1);
    assert.deepEqual(Array.from(s.exemptUserIds), ["12"]);
    assert.deepEqual(Array.from(s.safeTerms), ["Greta x", "ok"]);
    assert.deepEqual({ ...s.categoryConfidence }, { hate: 1 });
    assert.equal(policy.exemptionReason({ isStaff: true, isBot: false, isServerOwner: false }, s), "staff");
    assert.equal(policy.exemptionReason({ isStaff: false, isBot: false, isServerOwner: true }, s), null);
    assert.equal(policy.exemptionReason({ isStaff: false, isBot: false, isServerOwner: false, userId: "12" }, s), "allowed_user");
});

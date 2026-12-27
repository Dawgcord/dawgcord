const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const crypto = require("node:crypto");
const hpke = require("@hpke/core");
const load = (file, imports) => {
    const module = { exports: {} };
    vm.runInNewContext(
        ts.transpileModule(fs.readFileSync(file, "utf8"), {
            compilerOptions: {
                module: ts.ModuleKind.CommonJS,
                target: ts.ScriptTarget.ES2022,
                esModuleInterop: true,
            },
        }).outputText,
        {
            module,
            exports: module.exports,
            require: (name) => imports[name] ?? require(name),
            process,
            Buffer,
            crypto: crypto.webcrypto,
            TextEncoder,
            TextDecoder,
            Uint8Array,
            ArrayBuffer,
            DataView,
            Blob,
            atob,
            btoa,
        },
    );
    return module.exports;
};
const bytes = load("client/e2ee/src/bytes.ts", {});
const client = load("client/e2ee/src/crypto.ts", { "./bytes": bytes });
const safetyNoticeText = load("client/e2ee/src/safetyNoticeText.ts", {});
const files = load("client/e2ee/src/files.ts", {
    "./bytes": bytes,
    "./safetyNoticeText": safetyNoticeText,
});
const deviceId = (key) => crypto.createHash("sha256").update(Buffer.from(key, "base64url")).digest().subarray(0, 16).toString("base64url");
const deviceMessage = (u, d, k) => `fosscord-e2ee/v1/device\n${u}\n${d}\n${k}`;
const prekeyMessage = (d, i, k) => `fosscord-e2ee/v1/prekey\n${d}\n${i}\n${k}`;
const backupMessage = (u, k) => `fosscord-e2ee/v1/backup-key\n${u}\n${k}`;
const sign = (key, value) => crypto.sign(null, Buffer.from(value), key).toString("base64url");
async function harness() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fosscord-system-crypto-"));
    const original = process.env.E2EE_SYSTEM_KEY_DIR;
    process.env.E2EE_SYSTEM_KEY_DIR = dir;
    const identities = new Map(),
        devices = new Map();
    const identityRepo = {
        exists: async ({ where }) => identities.has(where.user_id),
        findOne: async ({ where }) => identities.get(where.user_id),
        insert: async (value) => identities.set(value.user_id, value),
    };
    const deviceRepo = {
        exists: async ({ where }) => [...devices.values()].some((d) => d.user_id === where.user_id),
        findOne: async ({ where }) => devices.get(where.id),
        insert: async (value) => devices.set(value.id, value),
    };
    const entities = {
        E2eeIdentity: identityRepo,
        E2eeDevice: deviceRepo,
        getDatabase: () => ({
            transaction: async (fn) => fn({ query: async () => [], getRepository: (entity) => entity }),
        }),
    };
    const directory = async (ids) =>
        Object.fromEntries(
            ids.map((id) => [
                id,
                {
                    identity_key: identities.get(id)?.public_key,
                    devices: [...devices.values()]
                        .filter((d) => d.user_id === id)
                        .map((d) => ({
                            device_id: d.id,
                            status: d.status,
                            signing_key: d.signing_key,
                            identity_signature: d.identity_signature,
                            prekey: {
                                id: d.prekey_id,
                                public_key: d.prekey_public,
                                signature: d.prekey_signature,
                            },
                        })),
                },
            ]),
        );
    const source = () =>
        load("src/api/util/utility/systemEncryption.ts", {
            "@spacebar/database": entities,
            "@spacebar/schemas": { UserFlags: { FLAGS: { SYSTEM: 8n } } },
            "./e2ee": {
                e2eeDeviceId: deviceId,
                e2eeDeviceMessage: deviceMessage,
                e2eePrekeyMessage: prekeyMessage,
                e2eeBackupKeyMessage: backupMessage,
                e2eeLimits: () => ({ maxEnvelopeDevices: 32 }),
                e2eeUserKeys: directory,
            },
        });
    const sender = { id: "1234567890", username: "dawgcord", flags: 8 };
    const recipient = "1234567891";
    const identity = crypto.generateKeyPairSync("ed25519"),
        signing = crypto.generateKeyPairSync("ed25519"),
        prekey = crypto.generateKeyPairSync("x25519");
    const pub = (pair) => pair.publicKey.export({ format: "jwk" }).x;
    const id = deviceId(pub(signing));
    identities.set(recipient, { user_id: recipient, public_key: pub(identity) });
    devices.set(id, {
        id,
        user_id: recipient,
        status: "active",
        signing_key: pub(signing),
        identity_signature: sign(identity.privateKey, deviceMessage(recipient, id, pub(signing))),
        prekey_id: 1,
        prekey_public: pub(prekey),
        prekey_signature: sign(signing.privateKey, prekeyMessage(id, 1, pub(prekey))),
    });
    return {
        helper: source(),
        source,
        sender,
        recipient,
        prekey,
        identities,
        devices,
        entities,
        identity,
        signing,
        directory,
        dir,
        cleanup() {
            fs.rmSync(dir, { recursive: true, force: true });
            if (original === undefined) delete process.env.E2EE_SYSTEM_KEY_DIR;
            else process.env.E2EE_SYSTEM_KEY_DIR = original;
        },
    };
}

const verifyEd25519 = (pub, message, sig) => {
    try {
        return crypto.verify(null, Buffer.from(message), crypto.createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: pub }, format: "jwk" }), Buffer.from(sig, "base64url"));
    } catch {
        return false;
    }
};
const e2eeHelpers = {
    decodeKey: (s, length) => {
        const b = Buffer.from(s, "base64url");
        return b.length === length ? b : null;
    },
    e2eeDeviceId: deviceId,
    e2eeDeviceMessage: deviceMessage,
    e2eeRotationMessage: (u, p, n) => `fosscord-e2ee/v1/identity-rotate\n${u}\n${p}\n${n}`,
    e2eeLimits: () => ({ maxEnvelopeBytes: 1 << 20 }),
    verifyEd25519,
};
const card = { type: "safety_system_notification", fields: [{ name: "header", value: "Your account is limited" }] };

test("old encrypted official messages are rewritten as plain messages with readable files, once", async () => {
    const h = await harness();
    try {
        const channelId = "1234567892";
        const original = crypto.randomBytes(150000);
        const [sealedFile] = h.helper.encryptSystemFiles([{ fieldname: "files[0]", originalname: "notice photo.png", mimetype: "image/png", buffer: original }]);
        const messageId = "1234567893";
        const encrypted = await h.helper.encryptSystemPayload(h.sender, [h.recipient], channelId, messageId, {
            content: "Read this",
            attachments: [sealedFile.meta],
            embeds: [card],
        });
        const message = { id: messageId, nonce: messageId, channel_id: channelId, author_id: h.sender.id, timestamp: new Date(), flags: 4, encrypted };
        const stored = new Map([[`attachments/${channelId}/55/${sealedFile.meta.name}`, sealedFile.buffer]]);
        const attachments = [{ id: "55", message_id: messageId, filename: sealedFile.meta.name }];
        const updates = [];
        const events = [];
        const channel = { id: channelId, type: 1, e2ee_enabled_at: new Date(), recipients: [{ user_id: h.sender.id }, { user_id: h.recipient }] };
        const plainCalls = [];
        const db = {
            ...h.entities,
            Message: {
                find: async () => (message.encrypted ? [message] : []),
                findOne: async () => ({ toJSON: () => ({ ...message }) }),
                update: async (where, value) => {
                    updates.push(value);
                    Object.assign(message, value);
                },
            },
            Channel: {
                findOne: async () => ({ id: channelId, type: 1, guild_id: null }),
                find: async () => [channel],
            },
            Recipient: {
                find: async ({ where }) => (where.user_id ? (where.user_id === h.sender.id ? [{ channel_id: channelId }] : []) : channel.recipients),
            },
            Attachment: {
                find: async () => attachments,
                update: async ({ id }, value) =>
                    Object.assign(
                        attachments.find((a) => a.id === id),
                        value,
                    ),
            },
            User: { find: async () => [] },
            SYSTEM_CONVERSATION_USERNAMES: ["dawgcord", "appeals", "systemupdates"],
        };
        db.E2eeDevice.findOne = async ({ where }) => {
            const d = h.devices.get(where.id);
            return d && (!where.user_id || d.user_id === where.user_id) ? d : null;
        };
        const appeals = { id: "1234567899", username: "appeals", flags: 8 };
        const accounts = { getSystemAccount: async (kind) => (kind === "official" ? h.sender : appeals) };
        const decryptor = load("src/api/util/utility/officialConversations.ts", {
            "@spacebar/database": db,
            "@spacebar/schemas": { ChannelType: { DM: 1 } },
            "./systemAccounts": accounts,
            "./systemEncryption": h.helper,
            "./e2ee": e2eeHelpers,
        });
        const converter = () =>
            load("src/api/util/utility/systemConversations.ts", {
                "@spacebar/database": db,
                "@spacebar/schemas": { ChannelType: { DM: 1, GROUP_DM: 3 } },
                "@spacebar/util": { emitEvent: async (event) => events.push(event), MessageFlags: { FLAGS: { SUPPRESS_EMBEDS: 4n } } },
                "@spacebar/cdn/util/Storage": {
                    storage: {
                        get: async (key) => stored.get(key) ?? null,
                        set: async (key, value) => stored.set(key, value),
                        delete: async (key) => stored.delete(key),
                    },
                },
                "./systemAccounts": {
                    ...accounts,
                    plainSystemConversation: async (c) => {
                        plainCalls.push(c.id);
                        const was = !!c.e2ee_enabled_at;
                        c.e2ee_enabled_at = null;
                        return was;
                    },
                },
                "./officialConversations": decryptor,
                "./systemEncryption": h.helper,
            });
        const first = await converter().convertSystemConversations();
        assert.equal(first.channels, 1);
        assert.equal(first.converted, 1);
        assert.equal(first.failed, 0);
        assert.equal(message.encrypted, null);
        assert.equal(message.content, "Read this");
        assert.deepEqual(JSON.parse(JSON.stringify(message.embeds)), [card]);
        assert.equal(message.flags, 0);
        assert.equal(attachments[0].filename, "notice_photo.png");
        assert.equal(attachments[0].content_type, "image/png");
        assert.equal(attachments[0].size, original.length);
        assert.ok(stored.get(`attachments/${channelId}/55/notice_photo.png`).equals(original));
        assert.equal(stored.has(`attachments/${channelId}/55/${sealedFile.meta.name}`), false);
        const updated = events.filter((e) => e.event === "MESSAGE_UPDATE");
        assert.equal(updated.length, 1);
        assert.equal(updated[0].data.encrypted, null);

        const second = await converter().convertSystemConversations();
        assert.deepEqual(JSON.parse(JSON.stringify(second)), { channels: 0, converted: 0, failed: 0 });
        assert.equal(updates.length, 1);
    } finally {
        h.cleanup();
    }
});

test("a message the server can't open stays as it is and doesn't stop the rest", async () => {
    const h = await harness();
    try {
        const channelId = "1234567892";
        const good = await h.helper.encryptSystemPayload(h.sender, [h.recipient], channelId, "11", { content: "Readable" });
        const bad = { ...(await h.helper.encryptSystemPayload(h.sender, [h.recipient], channelId, "12", { content: "Tampered" })) };
        bad.ct = Buffer.from("x".repeat(40)).toString("base64url");
        const messages = [
            { id: "12", nonce: "12", channel_id: channelId, author_id: h.sender.id, timestamp: new Date(), flags: 0, encrypted: bad },
            { id: "11", nonce: "11", channel_id: channelId, author_id: h.sender.id, timestamp: new Date(), flags: 0, encrypted: good },
        ];
        const channel = { id: channelId, type: 1, e2ee_enabled_at: null, recipients: [{ user_id: h.sender.id }, { user_id: h.recipient }] };
        const db = {
            ...h.entities,
            Message: {
                find: async ({ where }) => {
                    const skip = where.id ? JSON.stringify(where.id) : "";
                    return messages.filter((m) => m.encrypted && !skip.includes(`"${m.id}"`));
                },
                findOne: async ({ where }) => ({ toJSON: () => messages.find((m) => m.id === where.id) }),
                update: async ({ id }, value) =>
                    Object.assign(
                        messages.find((m) => m.id === id),
                        value,
                    ),
            },
            Channel: { findOne: async () => ({ id: channelId, type: 1, guild_id: null }), find: async () => [channel] },
            Recipient: { find: async ({ where }) => (where.user_id ? (where.user_id === h.sender.id ? [{ channel_id: channelId }] : []) : channel.recipients) },
            Attachment: { find: async () => [], update: async () => {} },
            User: { find: async () => [] },
            SYSTEM_CONVERSATION_USERNAMES: [],
        };
        db.E2eeDevice.findOne = async ({ where }) => h.devices.get(where.id) ?? null;
        const accounts = { getSystemAccount: async (kind) => (kind === "official" ? h.sender : { id: "9", username: "appeals", flags: 8 }) };
        const decryptor = load("src/api/util/utility/officialConversations.ts", {
            "@spacebar/database": db,
            "@spacebar/schemas": { ChannelType: { DM: 1 } },
            "./systemAccounts": accounts,
            "./systemEncryption": h.helper,
            "./e2ee": e2eeHelpers,
        });
        const { IsNull } = require("typeorm");
        const result = await load("src/api/util/utility/systemConversations.ts", {
            "@spacebar/database": db,
            "@spacebar/schemas": { ChannelType: { DM: 1, GROUP_DM: 3 } },
            "@spacebar/util": { emitEvent: async () => {}, MessageFlags: { FLAGS: { SUPPRESS_EMBEDS: 4n } } },
            "@spacebar/cdn/util/Storage": { storage: {} },
            "./systemAccounts": { ...accounts, plainSystemConversation: async () => false },
            "./officialConversations": decryptor,
            "./systemEncryption": h.helper,
            typeorm: {
                IsNull,
                Not: (value) => ({ not: value }),
                In: (values) => ({ in: values }),
            },
        }).convertSystemConversations();
        assert.equal(result.converted, 1);
        assert.equal(result.failed, 1);
        assert.equal(messages[1].content, "Readable");
        assert.ok(messages[0].encrypted);
    } finally {
        h.cleanup();
    }
});

test("system DMs go out as plain messages: card text, the card itself and decrypted announcement files", async () => {
    const h = await harness();
    try {
        const sent = [];
        const uploaded = [];
        const file = Buffer.from("announcement attachment");
        const sealed = h.helper.encryptSystemFiles([{ fieldname: "files[0]", originalname: "rules.txt", mimetype: "text/plain", buffer: file }]);
        const channel = { id: "77", type: 1, e2ee_enabled_at: null, recipients: [] };
        const accounts = load("src/api/util/utility/systemAccounts.ts", {
            "@spacebar/database": {
                Channel: { findOneOrFail: async () => channel, update: async () => ({ affected: 1 }) },
                Message: { findOne: async () => null },
                Recipient: { create: (value) => value, find: async () => [] },
                User: {},
                UserSettings: {},
                getDatabase: () => ({ query: async () => [{ channel_id: "77" }] }),
            },
            "@spacebar/util": {
                Config: { get: () => ({ general: { instanceName: "Dawgcord" } }) },
                emitEvent: async () => {},
                Rights: { FLAGS: { SEND_MESSAGES: 1n, SELF_ADD_REACTIONS: 2n, BYPASS_RATE_LIMITS: 4n } },
                Snowflake: { generate: () => "500" },
                uploadMessageFiles: async (where, files) => {
                    uploaded.push(...files);
                    return files.map((f) => ({ filename: f.originalname }));
                },
            },
            "@spacebar/schemas": { ChannelType: { DM: 1 }, UserFlags: { FLAGS: { SYSTEM: 8n } } },
            "@spacebar/util/dtos/MessageOptions": {},
            "../handlers/Message": { sendMessage: async (value) => (sent.push(value), value) },
            "./systemEncryption": h.helper,
            "./safetyMessageText": { systemEmbedText: (embed) => [`**${embed.fields[0].value}**`] },
            "../handlers/DirectMessage": { reopenDirectMessage: async () => {} },
        });
        await accounts.sendEncryptedSystemDM(h.sender, h.recipient, { content: "Hello", embeds: [card], encryptedFiles: sealed });
        assert.equal(sent.length, 1);
        assert.equal(sent[0].content, "Hello\n\n**Your account is limited**");
        assert.deepEqual(sent[0].embeds, [card]);
        assert.equal(sent[0].encrypted, undefined);
        assert.equal(uploaded[0].originalname, "rules.txt");
        assert.equal(uploaded[0].mimetype, "text/plain");
        assert.ok(uploaded[0].buffer.equals(file));
    } finally {
        h.cleanup();
    }
});

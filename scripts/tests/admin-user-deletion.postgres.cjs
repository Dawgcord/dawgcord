/* SPDX-License-Identifier: AGPL-3.0-only */
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const root = path.resolve(__dirname, "../..");

async function runDeletionIntegration() {
    const schema = `admin_delete_${randomUUID().replaceAll("-", "")}`;
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "admin-delete-test-"));
    process.env.DATABASE = process.env.ADMIN_DELETION_TEST_DATABASE;
    process.env.CONFIG_PATH = path.join(scratch, "config.json");
    process.env.STORAGE_LOCATION = path.join(scratch, "storage");
    const { DataSource } = require("typeorm");
    const { Pool } = require("pg");
    const database = require(`${root}/dist/database/Database.js`);
    const entities = require(`${root}/dist/database/entities/index.js`);
    const pool = new Pool({ connectionString: process.env.ADMIN_DELETION_TEST_DATABASE });
    await pool.query(`CREATE SCHEMA "${schema}"`);
    let ds;
    try {
        ds = new DataSource({
            type: "postgres",
            schema,
            url: process.env.DATABASE,
            entities: [`${root}/dist/database/entities/*.js`],
            synchronize: true,
            installExtensions: false,
            poolSize: 1,
        });
        await ds.initialize();
        database.dbConnection = ds;
        await ds.query(`SET search_path TO "${schema}"`);
        console.log("Fresh isolated schema created", ds.entityMetadatas.length, "entities");
        const { Config } = require(`${root}/dist/util/util/Config.js`);
        require("node:fs").writeFileSync(
            process.env.CONFIG_PATH,
            JSON.stringify({
                general: { serverName: "http://localhost:3001" },
                api: { endpointPublic: "http://localhost:3001/api/v9" },
                cdn: { endpointPublic: "http://localhost:3001", endpointPrivate: "http://localhost:3001" },
                gateway: { endpointPublic: "ws://localhost:3001" },
            }),
        );
        await Config.init();
        const migration = require(`${root}/dist/database/migration/postgres/1791971005479-AiModeration.js`);
        const runner = ds.createQueryRunner();
        await new migration.AiModeration1791971005479().up(runner);
        await new migration.AiModeration1791971005479().up(runner);
        await runner.release();
        console.log("AI migration passed twice");
        const fs = require("node:fs"),
            vm = require("node:vm"),
            ts = require(`${root}/node_modules/typescript`);
        const events = [];
        const util = require(`${root}/dist/util/index.js`);
        const load = (file, imports) => {
            const module = { exports: {} };
            vm.runInNewContext(
                ts.transpileModule(fs.readFileSync(`${root}/${file}`, "utf8"), {
                    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
                }).outputText,
                {
                    module,
                    exports: module.exports,
                    console,
                    Buffer,
                    process,
                    Date,
                    Error,
                    AbortSignal,
                    setInterval,
                    clearInterval,
                    require: (name) => (name in imports ? imports[name] : require(name.startsWith("node:") ? name : `${root}/node_modules/${name}`)),
                },
            );
            return module.exports;
        };
        let deletionDatabase = ds;
        const deletion = load("src/api/util/utility/adminUserDeletion.ts", {
            "@spacebar/database": { ...entities, getDatabase: () => deletionDatabase },
            "@spacebar/schemas": require(`${root}/dist/schemas/index.js`),
            "@spacebar/util": {
                ...util,
                emitEvent: async (event) => {
                    events.push(event);
                    throw Error("notification service unavailable");
                },
            },
            "lambert-server/HTTPError": require(`${root}/dist/util/util/lambert-server/HTTPError.js`),
        });
        const fixture = (Entity, props) => {
            const instance = Entity.create(props);
            for (const c of ds.getMetadata(Entity).columns) {
                if (c.isNullable || c.default !== undefined || c.isGenerated || instance[c.propertyName] !== undefined) continue;
                instance[c.propertyName] = c.isArray
                    ? []
                    : ["json", "jsonb"].includes(c.type)
                      ? {}
                      : c.type === Boolean || c.type === "boolean"
                        ? false
                        : c.type === Date || String(c.type).includes("timestamp")
                          ? new Date()
                          : c.type === Number || ["bigint", "int8", "int", "integer", "float8", "int2", "smallint"].includes(c.type)
                            ? 0
                            : "";
            }
            return instance;
        };
        const { User, Guild, Member, Emoji, Ban, Team, UserSettingsProtos, Channel, Recipient } = entities;
        const admin = fixture(User, { username: "admin", discriminator: "0001", rights: String(util.Rights.FLAGS.OPERATOR), data: { valid_tokens_since: new Date(0) } });
        const target = fixture(User, { username: "target", discriminator: "0002", data: { valid_tokens_since: new Date(0) } });
        const friend = fixture(User, { username: "friend", discriminator: "0003", data: { valid_tokens_since: new Date(0) } });
        await ds.manager.save([admin, target, friend]);
        const guild = fixture(Guild, { name: "Deletion test", owner_id: friend.id, member_count: 2 });
        await ds.manager.save(guild);
        await ds.manager.save(fixture(Member, { id: target.id, guild_id: guild.id, roles: [] }));
        await ds.manager.save(fixture(Member, { id: friend.id, guild_id: guild.id, roles: [] }));
        const emoji = fixture(Emoji, { user_id: target.id, guild_id: guild.id, name: "emoji" });
        const ban = fixture(Ban, { user_id: friend.id, guild_id: guild.id, executor_id: target.id });
        const team = fixture(Team, { owner_user_id: target.id, name: "Team" });
        await ds.manager.save([emoji, ban, team]);
        await ds.manager.save(UserSettingsProtos.create({ user_id: target.id }));
        await deletion.deleteInstanceUser(target.id, admin.id, new util.Rights(admin.rights));
        assert.equal(await User.exists({ where: { id: target.id } }), false);
        assert.equal((await Emoji.findOneByOrFail({ id: emoji.id })).user_id, null);
        assert.equal((await Ban.findOneByOrFail({ id: ban.id })).executor_id, null);
        assert.equal((await Team.findOneByOrFail({ id: team.id })).owner_user_id, null);
        assert.equal((await Guild.findOneByOrFail({ id: guild.id })).member_count, 1);
        await deletion.deleteInstanceUser(target.id, admin.id, new util.Rights(admin.rights));
        console.log("Deletion with emoji, ban, team and settings references passed; notification failure and repeated deletion passed");
        const owner = fixture(User, { username: "owner", discriminator: "0004", data: { valid_tokens_since: new Date(0) } });
        await ds.manager.save(owner);
        const owned = fixture(Guild, { name: "Owned", owner_id: owner.id, member_count: 2 });
        await ds.manager.save(owned);
        await ds.manager.save([fixture(Member, { id: owner.id, guild_id: owned.id, roles: [] }), fixture(Member, { id: friend.id, guild_id: owned.id, roles: [] })]);
        await deletion.deleteInstanceUser(owner.id, admin.id, new util.Rights(admin.rights), { persistInstanceBan: false });
        assert.equal((await Guild.findOneByOrFail({ id: owned.id })).owner_id, friend.id);
        console.log("Guild owner transfer passed");
        const solo = fixture(User, { username: "solo", discriminator: "0005", data: { valid_tokens_since: new Date(0) } });
        await ds.manager.save(solo);
        const soloGuild = fixture(Guild, { name: "Solo", owner_id: solo.id, member_count: 1 });
        await ds.manager.save(soloGuild);
        const channel = fixture(Channel, { guild_id: soloGuild.id, type: 0, name: "general" });
        await ds.manager.save(channel);
        await ds.manager.update(Guild, { id: soloGuild.id }, { system_channel_id: channel.id });
        await ds.manager.save(fixture(Member, { id: solo.id, guild_id: soloGuild.id, roles: [] }));
        await deletion.deleteInstanceUser(solo.id, admin.id, new util.Rights(admin.rights));
        assert.equal(await Guild.exists({ where: { id: soloGuild.id } }), false);
        console.log("Last member guild deletion and channel reference cleanup passed");
        const rollbackUser = fixture(User, { username: "rollback", discriminator: "0006", data: { valid_tokens_since: new Date(0) } });
        await ds.manager.save(rollbackUser);
        const rollbackEmoji = fixture(Emoji, { user_id: rollbackUser.id, guild_id: guild.id, name: "rollback" });
        await ds.manager.save(rollbackEmoji);
        deletionDatabase = {
            transaction: (fn) =>
                ds.transaction(async (manager) => {
                    const original = manager.delete.bind(manager);
                    manager.delete = async (type, where) => {
                        if (type === User) throw Error("injected deletion failure");
                        return original(type, where);
                    };
                    return fn(manager);
                }),
        };
        await assert.rejects(deletion.deleteInstanceUser(rollbackUser.id, admin.id, new util.Rights(admin.rights)), /injected deletion failure/);
        assert.equal(await User.exists({ where: { id: rollbackUser.id } }), true);
        assert.equal((await Emoji.findOneByOrFail({ id: rollbackEmoji.id })).user_id, rollbackUser.id);
        assert.equal(await entities.InstanceBan.exists({ where: { user_id: rollbackUser.id } }), false);
        deletionDatabase = ds;
        console.log("Injected database failure rolls back account, references and ban");

        const dmUser = fixture(User, { username: "groupowner", discriminator: "0007", data: { valid_tokens_since: new Date(0) } });
        await ds.manager.save(dmUser);
        const group = fixture(Channel, { type: 3, owner_id: dmUser.id, name: "Group" });
        await ds.manager.save(group);
        await ds.manager.save([fixture(Recipient, { user_id: dmUser.id, channel_id: group.id }), fixture(Recipient, { user_id: friend.id, channel_id: group.id })]);
        await deletion.deleteInstanceUser(dmUser.id, admin.id, new util.Rights(admin.rights));
        assert.equal((await Channel.findOneByOrFail({ id: group.id })).owner_id, friend.id);
        assert.equal(await Recipient.count({ where: { channel_id: group.id } }), 1);
        console.log("Group DM ownership reassignment passed");

        const moderation = load("src/api/util/utility/aiModeration.ts", {
            "@spacebar/database": { ...entities, getDatabase: () => ds },
            "@spacebar/util/util/ProcessLifecycle": { ProcessLifecycle: { shutdownRequested: false } },
            "@spacebar/util/util/MessageFlags": { MessageFlags: { FLAGS: { EPHEMERAL: 64 } } },
            "./aiModerationProvider": {
                aiModerationConfig: () => ({ configured: true, provider: "groq", model: "mock" }),
                classifyModeration: async () => ({ flagged: true, categories: ["threat"], confidence: 0.8, language: "hu", reason: "Hungarian threat for review" }),
            },
        });
        const reviewChannel = fixture(Channel, { guild_id: guild.id, type: 0, name: "review" });
        await ds.manager.save(reviewChannel);
        const message = fixture(entities.Message, { guild_id: guild.id, channel_id: reviewChannel.id, author_id: friend.id, content: "Magyar tesztüzenet", attachments: [] });
        await ds.manager.save(message);
        await moderation.enqueueAiModeration(message);
        await moderation.enqueueAiModeration(message);
        assert.equal(await entities.AiModerationJob.count(), 1);
        await moderation.runAiModerationBatch();
        assert.equal(await entities.Report.count({ where: { type: "ai_message", message_id: message.id } }), 1);
        assert.equal(await entities.Message.exists({ where: { id: message.id } }), true);
        await moderation.enqueueAiModeration(message);
        assert.equal(await entities.AiModerationJob.count(), 1);
        assert.equal((await entities.AiModerationJob.findOneByOrFail({ message_id: message.id })).state, "complete");
        assert.equal((await entities.Report.findOneByOrFail({ message_id: message.id })).elements.language, "hu");
        console.log("Durable AI revision deduplication, SQL claims and evidence reports passed");
    } finally {
        if (ds?.isInitialized) await ds.destroy();
        database.dbConnection = undefined;
        await pool.query(`DROP SCHEMA "${schema}" CASCADE`);
        await pool.end();
        fs.rmSync(scratch, { recursive: true, force: true });
    }
}

test(
    "admin deletion is transactional across restrictive references, guild ownership and notifications",
    { skip: !process.env.ADMIN_DELETION_TEST_DATABASE },
    runDeletionIntegration,
);
module.exports = { runDeletionIntegration };

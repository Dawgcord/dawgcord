/* SPDX-License-Identifier: AGPL-3.0-only */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadModule } = require("./helpers/route-harness.cjs");

const databaseUrl = process.env.IMAGE_CLEANUP_TEST_DATABASE;

async function connect() {
    const { Client } = require("pg");
    const client = new Client({ connectionString: databaseUrl });
    await client.connect();
    return client;
}

const id = () => `${BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000))}`;

async function insert(client, table, values) {
    const { rows: columns } = await client.query(
        `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = $1 AND is_nullable = 'NO' AND column_default IS NULL`,
        [table],
    );
    const row = { ...values };
    for (const { column_name: name, data_type: type } of columns) {
        if (name in row) continue;
        row[name] = type === "ARRAY" ? "{}" : /int|numeric/.test(type) ? 0 : type === "boolean" ? false : /timestamp|date/.test(type) ? new Date() : /json/.test(type) ? "{}" : "";
    }
    const names = Object.keys(row);
    await client.query(`INSERT INTO "${table}" (${names.map((name) => `"${name}"`).join(", ")}) VALUES (${names.map((_, index) => `$${index + 1}`).join(", ")})`, Object.values(row));
}

const queued = async (client, prefix) =>
    (await client.query(`SELECT "path" FROM "image_file_deletes" WHERE "path" LIKE $1 ORDER BY "path"`, [`${prefix}%`])).rows.map((row) => row.path);

function sweeper(client, deleteFile) {
    const deleted = [];
    const { sweepImageFiles } = loadModule(
        "src/api/util/handlers/ImageFiles.ts",
        {
            "../../../util/util/ProcessLifecycle": { ProcessLifecycle: { eventEmitter: { once() {} } } },
            "@spacebar/database": { getDatabase: () => ({ query: async (sql, params = []) => (await client.query(sql, params)).rows }) },
            "@spacebar/util": {
                deleteFile:
                    deleteFile ??
                    (async (path) => {
                        deleted.push(path);
                    }),
            },
        },
        { setImmediate, setInterval, clearInterval, Promise, String, RegExp },
    );
    return { deleted, sweep: sweepImageFiles };
}

const age = (client) => client.query(`UPDATE "image_file_deletes" SET "created_at" = now() - interval '1 minute'`);

test("a replaced avatar is deleted once nothing shows it", { skip: !databaseUrl }, async () => {
    const client = await connect();
    try {
        const user = id();
        await insert(client, "users", { id: user, username: `img${user}`, discriminator: "0001", avatar: "first" });
        await client.query(`UPDATE "users" SET "avatar" = 'second' WHERE "id" = $1`, [user]);
        assert.deepEqual(await queued(client, `avatars/${user}/`), [`avatars/${user}/first`]);
        await age(client);
        const { deleted, sweep } = sweeper(client);
        await sweep();
        assert.deepEqual(deleted, [`/avatars/${user}/first`]);
        assert.deepEqual(await queued(client, `avatars/${user}/`), []);
    } finally {
        await client.end();
    }
});

test("an avatar that a recent avatar or a sent message still shows stays", { skip: !databaseUrl }, async () => {
    const client = await connect();
    try {
        const user = id();
        await insert(client, "users", { id: user, username: `img${user}`, discriminator: "0001", avatar: "kept", recent_avatars: JSON.stringify([{ storage_hash: "kept" }]) });
        await client.query(`UPDATE "users" SET "avatar" = 'next' WHERE "id" = $1`, [user]);
        await age(client);
        const { deleted, sweep } = sweeper(client);
        await sweep();
        assert.deepEqual(
            deleted.filter((path) => path.includes(user)),
            [],
        );
        assert.deepEqual(await queued(client, `avatars/${user}/`), []);
    } finally {
        await client.end();
    }
});

test("setting the same picture again before the sweep keeps it", { skip: !databaseUrl }, async () => {
    const client = await connect();
    try {
        const guild = id();
        await insert(client, "guilds", { id: guild, name: "images", icon: "same" });
        await client.query(`UPDATE "guilds" SET "icon" = 'other' WHERE "id" = $1`, [guild]);
        await client.query(`UPDATE "guilds" SET "icon" = 'same' WHERE "id" = $1`, [guild]);
        await age(client);
        const { deleted, sweep } = sweeper(client);
        await sweep();
        assert.deepEqual(
            deleted.filter((path) => path.includes(guild)),
            [`/icons/${guild}/other`],
        );
    } finally {
        await client.end();
    }
});

test("a failed delete stays queued for a later sweep", { skip: !databaseUrl }, async () => {
    const client = await connect();
    try {
        const guild = id();
        await insert(client, "guilds", { id: guild, name: "images", banner: "old" });
        await client.query(`UPDATE "guilds" SET "banner" = NULL WHERE "id" = $1`, [guild]);
        await age(client);
        const { sweep } = sweeper(client, async () => {
            throw new Error("cdn down");
        });
        await sweep();
        assert.deepEqual(await queued(client, `banners/${guild}/`), [`banners/${guild}/old`]);
        await client.query(`DELETE FROM "image_file_deletes" WHERE "path" = $1`, [`banners/${guild}/old`]);
    } finally {
        await client.end();
    }
});

test("pictures that were never replaced and recent uploads are left alone", { skip: !databaseUrl }, async () => {
    const client = await connect();
    try {
        const user = id();
        await insert(client, "users", { id: user, username: `img${user}`, discriminator: "0001", avatar: "fresh" });
        await client.query(`UPDATE "users" SET "bio" = 'changed' WHERE "id" = $1`, [user]);
        assert.deepEqual(await queued(client, `avatars/${user}/`), []);
        await client.query(`UPDATE "users" SET "avatar" = 'newer' WHERE "id" = $1`, [user]);
        const { deleted, sweep } = sweeper(client);
        await sweep();
        assert.deepEqual(
            deleted.filter((path) => path.includes(user)),
            [],
        );
        assert.deepEqual(await queued(client, `avatars/${user}/`), [`avatars/${user}/fresh`]);
        await client.query(`DELETE FROM "image_file_deletes" WHERE "path" = $1`, [`avatars/${user}/fresh`]);
    } finally {
        await client.end();
    }
});

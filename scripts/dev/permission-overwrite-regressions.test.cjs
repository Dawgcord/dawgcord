// Permission overwrite precedence regressions. Load the actual TypeScript
// implementation with lightweight mocks so the algorithm can be tested without a database.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const ts = require("typescript");

const entityStub = class {};
const mocks = {
  "../../database/entities": {
    Application: entityStub,
    Channel: entityStub,
    Guild: entityStub,
    Member: Object.assign(class {}, { update: async () => undefined }),
    Role: entityStub,
    ThreadMember: entityStub,
    User: entityStub,
  },
  "lambert-server/HTTPError": { HTTPError: class HTTPError extends Error {} },
  "./Constants": { DiscordApiErrors: {} },
  "@spacebar/schemas": {
    ChannelPermissionOverwriteType: { role: 0, member: 1 },
    ChannelType: { GUILD_PRIVATE_THREAD: 12 },
    UserFlags: { FLAGS: { QUARANTINED: 1n << 44n } },
  },
  typeorm: {
    ArrayContains: (value) => value,
    EntityNotFoundError: class EntityNotFoundError extends Error {},
  },
  "@spacebar/util": { OrmUtils: { keysToObject: (value) => value } },
};

function loadPermissions() {
  const load = (relativeFile) => {
    const file = path.resolve(__dirname, "../..", relativeFile);
    const module = { exports: {} };
    const output = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;
    vm.runInNewContext(output, {
      module,
      exports: module.exports,
      require: (name) => {
        if (name === "./BitField") return load("src/util/util/BitField.ts");
        if (Object.hasOwn(mocks, name)) return mocks[name];
        return require(name);
      },
      BigInt,
      Date,
      console,
    });
    return module.exports;
  };
  return load("src/util/util/Permissions.ts").Permissions;
}

const Permissions = loadPermissions();
const ROLE = 0;
const MEMBER = 1;
const guildId = "guild";
const userId = "user";
const role = (id, permissions = "0") => ({ id, permissions });
const overwrite = (id, type, allow = "0", deny = "0") => ({ id, type, allow, deny });
const user = (roles) => ({ id: userId, roles, communication_disabled_until: null, flags: 0 });
const guild = (...roles) => ({ id: guildId, owner_id: "owner", roles });

const sampleOverwrites = [
  overwrite("members", ROLE, "0", "377959221824"),
  overwrite("en", ROLE, "1024", "0"),
  overwrite(guildId, ROLE, "0", "1024"),
];

test("the provided en-chat overwrite order cannot let @everyone undo the EN allow", () => {
  const result = Permissions.finalPermission({
    user: user([guildId, "members", "en"]),
    guild: guild(role(guildId), role("members"), role("en")),
    channel: { overwrites: sampleOverwrites },
  });
  assert.equal(result.has("VIEW_CHANNEL"), true);

  const reversed = Permissions.finalPermission({
    user: user([guildId, "members", "en"]),
    guild: guild(role(guildId), role("members"), role("en")),
    channel: { overwrites: [...sampleOverwrites].reverse() },
  });
  assert.equal(reversed.has("VIEW_CHANNEL"), true);
});

test("matching role allows are aggregated after matching role denies", () => {
  const result = Permissions.finalPermission({
    user: user([guildId, "members", "en"]),
    guild: guild(role(guildId), role("members"), role("en")),
    channel: {
      overwrites: [
        overwrite("members", ROLE, "0", "1024"),
        overwrite("en", ROLE, "1024", "0"),
        overwrite(guildId, ROLE, "0", "1024"),
      ],
    },
  });
  assert.equal(result.has("VIEW_CHANNEL"), true);
});

test("@everyone deny still hides the channel when no assigned role grants view", () => {
  const result = Permissions.finalPermission({
    user: user([guildId, "members"]),
    guild: guild(role(guildId), role("members")),
    channel: { overwrites: sampleOverwrites.filter((item) => item.id !== "en") },
  });
  assert.equal(result.has("VIEW_CHANNEL"), false);
});

test("member deny overrides role allows, and member allow overrides @everyone deny", () => {
  const memberDeny = Permissions.finalPermission({
    user: user([guildId, "en"]),
    guild: guild(role(guildId), role("en")),
    channel: {
      overwrites: [
        overwrite(guildId, ROLE, "0", "1024"),
        overwrite("en", ROLE, "1024"),
        overwrite(userId, MEMBER, "0", "1024"),
      ],
    },
  });
  assert.equal(memberDeny.has("VIEW_CHANNEL"), false);

  const memberAllow = Permissions.finalPermission({
    user: user([guildId]),
    guild: guild(role(guildId)),
    channel: {
      overwrites: [overwrite(userId, MEMBER, "1024"), overwrite(guildId, ROLE, "0", "1024")],
    },
  });
  assert.equal(memberAllow.has("VIEW_CHANNEL"), true);
});

test("administrator permission bypasses channel denies", () => {
  const result = Permissions.finalPermission({
    user: user([guildId, "admin"]),
    guild: guild(role(guildId), role("admin", Permissions.FLAGS.ADMINISTRATOR.toString())),
    channel: { overwrites: [overwrite(guildId, ROLE, "0", "377959221824"), overwrite(userId, MEMBER, "0", "1024")] },
  });
  assert.equal(result.has("VIEW_CHANNEL"), true);
  assert.equal(result.has("SEND_MESSAGES"), true);
});

test("channel overwrites cannot grant administrator", () => {
  const result = Permissions.finalPermission({
    user: user([guildId]),
    guild: guild(role(guildId)),
    channel: { overwrites: [overwrite(userId, MEMBER, Permissions.FLAGS.ADMINISTRATOR.toString())] },
  });
  assert.equal(result.has("ADMINISTRATOR", false), false);
  assert.equal(result.has("SEND_MESSAGES"), false);
});

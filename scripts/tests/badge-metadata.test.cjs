const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const compiled = { exports: {} };
vm.runInNewContext(
    ts.transpileModule(fs.readFileSync("src/api/util/utility/badgeMetadata.ts", "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    { exports: compiled.exports, module: compiled, Set, Array, String },
);
const { badgeMetadata, badgeDisplayName, badgeUsesNoRarityByDefault, resolveBadgeRarity } = compiled.exports;

 test("Early Supporter includes the supplied legacy details", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(badgeMetadata("Early Supporter"))), {
        accessory_text: ["A Nitro original", "Very, very early"],
        subtitle: "A Nitro original",
        rarity: "Mythic",
        detail_label: "Legacy Badge",
        description: "Unlocked by subscribing to Nitro before October 10th, 2018, 7:20:00 PM PDT.",
        notice: "This badge is no longer available, but others are waiting. View your badges to see what you can unlock.",
    });
});

test("Dawgcord Partner includes the supplied legacy details", () => {
    const metadata = badgeMetadata("Discord Partner");
    assert.deepEqual(JSON.parse(JSON.stringify(metadata.accessory_text)), ["Community leader", "Lost to time"]);
    assert.equal(metadata.rarity, "Mythic");
    assert.equal(metadata.detail_label, "Legacy Badge");
    assert.equal(metadata.description, "Unlocked by being part of the Dawgcord Partner Program.");
    assert.match(metadata.notice, /badge is no longer available/);
});

test("HypeSquad Bravery includes its slogan, rarity, and unlock explanation", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(badgeMetadata("HypeSquad Bravery"))), {
        accessory_text: ["First in, no hesitation", "iykyk"],
        subtitle: "First in, no hesitation",
        rarity: "Rare",
        detail_label: "Legacy Badge",
        description: "Unlocked by taking a HypeSquad house quiz and getting sorted into Bravery.",
    });
});

test("known badges from the instance have built-in descriptions", () => {
    const names = [
        "Active Developer", "Bug Hunter", "Completed a Quest", "Early Supporter",
        "Early Verified Bot Developer", "Gold Bug Hunter", "HypeSquad Balance",
        "HypeSquad Bravery", "HypeSquad Brilliance", "HypeSquad Events",
        "Level 100 Reached (April Fools 2026)", "Last Meadow", "Moderator Programs Alumni",
        "Nitro (Subscriber)", "Nitro 1 month: Bronze", "Nitro 1 year: Platinum",
        "Nitro 2 years: Diamond", "Nitro 3 months: Silver", "Nitro 3 years: Emerald",
        "Nitro 5 years: Ruby", "Nitro 6+ years: Opal", "Nitro 6 months: Gold",
        "Orbs Apprentice", "Partnered Server Owner", "Discord Partner", "Staff", "Supports Commands",
    ];
    for (const name of names) {
        assert.ok(badgeMetadata(name).description, `missing fallback description for ${name}`);
    }
});

test("Nitro tier badges explain the subscription milestone", () => {
    const metadata = badgeMetadata("Nitro 1 month: Bronze");
    assert.equal(metadata.detail_label, "Nitro Subscription Milestone");
    assert.equal(metadata.description, "Unlocked after 1 month of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.");
    assert.equal(metadata.milestone_months, 1);
});

test("custom badge names remain without built-in metadata", () => {
    assert.deepEqual(JSON.parse(JSON.stringify(badgeMetadata("My Custom Badge"))), {});
});


test("Dawgcord Staff defaults to Professional lurker with Mythic rarity", () => {
    const metadata = badgeMetadata("Staff");
    assert.equal(metadata.subtitle, "Professional lurker");
    assert.deepEqual(JSON.parse(JSON.stringify(metadata.accessory_text)), ["Professional lurker", "Unlocked"]);
    assert.equal(metadata.rarity, "Mythic");
    assert.equal(metadata.description, "Unlocked by being a staff member of Dawgcord.");
});


test("platform staff, partner, and moderator alumni labels are canonicalized", () => {
    assert.equal(badgeDisplayName("Staff"), "Dawgcord Staff");
    assert.equal(badgeDisplayName("Discord Staff"), "Dawgcord Staff");
    assert.equal(badgeDisplayName("Partnered Server Owner"), "Dawgcord Partner");
    assert.equal(badgeDisplayName("Moderator Program Alumni"), "Moderator Programs Alumni");
    assert.equal(badgeDisplayName("Early Supporter"), "Early Supporter");
    assert.equal(badgeDisplayName("Level 100 Reached (April Fools 2026)"), "Last Meadow");
    assert.equal(badgeDisplayName("Last Meadow"), "Last Meadow");
    const lastMeadow = badgeMetadata("Last Meadow");
    assert.equal(lastMeadow.rarity, "None");
    assert.equal(lastMeadow.detail_label, "Level 100 Reached");
    assert.match(lastMeadow.description, /Last Meadow April Fool/i);
});

test("client badge details patch fetches metadata and renders rarity/subtitle", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /v9\/badges\/metadata/);
    assert.match(source, /metadata\.accessory_text/);
    assert.match(source, /metadata\.rarity/);
    assert.match(source, /metadata\.detail_description/);
    assert.match(source, /metadataUrls/);
    assert.match(source, /panelPresentationMatches/);
    assert.match(source, /clearStalePresentation/);
    assert.match(source, /Dawgcord Staff/);
});


test("rarity resolver preserves every saved tier and lets None disable the chip", () => {
    for (const tier of ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"]) {
        assert.equal(resolveBadgeRarity("My Custom Badge", tier), tier);
    }
    assert.equal(resolveBadgeRarity("Active Developer", "Rare"), "Rare");
    assert.equal(resolveBadgeRarity("Dawgcord Staff", "Epic"), "Epic");
    assert.equal(resolveBadgeRarity("Dawgcord Staff", "None"), null);
    assert.equal(resolveBadgeRarity("Dawgcord Staff", "none"), null);
});

test("built-in rarity defaults are retained for known badges", () => {
    assert.equal(resolveBadgeRarity("HypeSquad Bravery", null), "Rare");
    assert.equal(resolveBadgeRarity("Bug Hunter", null), "Rare");
    assert.equal(resolveBadgeRarity("Moderator Programs Alumni", null), "Mythic");
    assert.equal(resolveBadgeRarity("Early Supporter", null), "Mythic");
    assert.equal(resolveBadgeRarity("Last Meadow", null), null);
    assert.equal(resolveBadgeRarity("Level 100 Reached (April Fools 2026)", null), null);
    assert.equal(resolveBadgeRarity("My Custom Badge", null), "Common");
});

test("Pride and Orbs badges have no rarity by default", () => {
    assert.equal(badgeUsesNoRarityByDefault("Pride Rainbow"), true);
    assert.equal(resolveBadgeRarity("Pride Rainbow", null), null);
    assert.equal(resolveBadgeRarity("Orbs Apprentice", null), null);
    assert.equal(resolveBadgeRarity("Orb Appearance", null), null);
    assert.equal(resolveBadgeRarity("Orbs Apprentice", "Rare"), "Rare");
});

test("admin badge editor includes None and explicitly restores the saved rarity value", () => {
    const source = fs.readFileSync("assets/public/admin/admin.js", "utf8");
    assert.match(source, /value="None"/);
    assert.match(source, /raritySelect\.value = badge\?\.rarity \?\? ""/);
});


test("badge details patch handles reused-panel navigation and smaller directory icons", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /v28:/);
    assert.match(source, /badgeSlot__.*width:48px!important;height:48px!important/s);
    assert.match(source, /badge-icons\/\$\{iconHash\}\.png/);
    assert.match(source, /removeViewYours/);
    assert.match(source, /isPrideBadge/);
    assert.match(source, /panelPresentationMatches\(panel, title, metadata, signature\)/);
    assert.match(source, /clearStalePresentation\(panel\)/);
    assert.match(source, /dawgcord-badge-detail-label/);
    assert.match(source, /badgeSlotIcon.*width:24px!important;height:24px!important/s);
    assert.match(source, /color:var\(--text-subtle\)!important/);
});


test("client fallbacks include Nitro milestone and Moderator Program details", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    for (const name of [
        "Nitro 1 month: Bronze", "Nitro 3 months: Silver", "Nitro 6 months: Gold",
        "Nitro 1 year: Platinum", "Nitro 2 years: Diamond", "Nitro 3 years: Emerald",
        "Nitro 5 years: Ruby", "Nitro 6+ years: Opal", "Moderator Programs Alumni",
    ]) assert.ok(source.includes(`name: "${name}"`), `missing local fallback for ${name}`);
    assert.match(source, /metadataForPanel/);
    assert.match(source, /selectedBadgeIcon/);
    assert.match(source, /badgeSlotIcon.*width:24px!important;height:24px!important/s);
    assert.match(source, /signature = "v28:"/);
});


test("v20 client supplies Nitro/Moderator fallbacks and lifecycle controls and creates missing detail text", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    for (const name of [
        "Nitro 1 month: Bronze", "Nitro 3 months: Silver", "Nitro 6 months: Gold",
        "Nitro 1 year: Platinum", "Nitro 2 years: Diamond", "Nitro 3 years: Emerald",
        "Nitro 5 years: Ruby", "Nitro 6+ years: Opal", "Moderator Programs Alumni",
    ]) assert.ok(source.includes(`name: "${name}"`), `missing local fallback for ${name}`);
    assert.match(source, /metadataForPanel/);
    assert.match(source, /selectedBadgeIcon/);
    assert.match(source, /ensureDetailDescription/);
    assert.match(source, /restoreNativeDetailText/);
    assert.match(source, /badgeSlotIcon.*width:24px!important;height:24px!important/s);
    assert.match(source, /signature = "v28:"/);
});


test("Moderator Program Alumni singular/plural names resolve to Mythic with populated details", () => {
    const plural = badgeMetadata("Moderator Programs Alumni");
    const singular = badgeMetadata("Moderator Program Alumni");
    assert.equal(plural.rarity, "Mythic");
    assert.equal(singular.rarity, "Mythic");
    assert.equal(singular.detail_label, "Legacy Badge");
    assert.match(singular.description, /moderator programs/i);
    assert.deepEqual(JSON.parse(JSON.stringify(singular.accessory_text)), ["Moderator program alumnus", "Unlocked"]);
});

test("Nitro milestone metadata includes a short subtitle and accessory labels", () => {
    const metadata = badgeMetadata("Nitro 6+ years: Opal");
    assert.equal(metadata.subtitle, "6+ years of Nitro");
    assert.deepEqual(JSON.parse(JSON.stringify(metadata.accessory_text)), ["6+ years of Nitro", "Unlocked"]);
    assert.equal(metadata.milestone_months, 72);
});

test("client avoids replacing descriptionTextGroup and creates a Nitro progress fallback", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /descriptionTextSelector = '\[class\*="descriptionText__"\]'/);
    assert.doesNotMatch(source, /querySelector\('\[class\*="descriptionText"\]'\)/);
    assert.match(source, /function ensureNitroTimeline/);
    assert.match(source, /tierTimelineGrid__64bbc/);
    assert.match(source, /Subscriber milestone|months of Nitro/);
    assert.match(source, /ensureBadgeNotice\(panel, metadata\)/);
    assert.match(source, /key\(title\.textContent\) !== key\(metadata\.name\)/);
});

test("migration corrects only stale Mythic rarity for Moderator Program Alumni", () => {
    const source = fs.readFileSync("src/database/migration/postgres/1793431000000-FixModeratorProgramBadgeRarity.ts", "utf8");
    assert.match(source, /SET "rarity" = 'Epic'/);
    assert.match(source, /moderator programs alumni/);
    assert.match(source, /moderator program alumni/);
    assert.match(source, /= 'mythic'/);
});


test("native Nitro Opal/Gold titles resolve to the corresponding milestone metadata", () => {
    const opal = badgeMetadata("Nitro Opal");
    assert.equal(opal.milestone_months, 72);
    assert.equal(opal.rarity, "Mythic");
    assert.match(opal.description, /6\+ years/);
    const gold = badgeMetadata("Nitro Gold");
    assert.equal(gold.milestone_months, 6);
    assert.equal(gold.rarity, "Rare");
});

test("singular Orb Apprentice gets the expected subtitle and no default rarity", () => {
    const metadata = badgeMetadata("Orb Apprentice");
    assert.equal(metadata.subtitle, "This is just the beginning...");
    assert.deepEqual(JSON.parse(JSON.stringify(metadata.accessory_text)), ["This is just the beginning...", "Unlocked"]);
    assert.equal(resolveBadgeRarity("Orb Apprentice", null), null);
});

test("admin badge editor exposes saved legacy/unavailable checkboxes and serializes them", () => {
    const admin = fs.readFileSync("assets/public/admin/admin.js", "utf8");
    const schemas = JSON.parse(fs.readFileSync("assets/schemas.json", "utf8"));
    assert.match(admin, /name="is_legacy"/);
    assert.match(admin, /name="is_unavailable"/);
    assert.match(admin, /is_legacy: Boolean\(form\.elements\.namedItem\("is_legacy"\)\?\.checked\)/);
    assert.match(admin, /is_unavailable: Boolean\(form\.elements\.namedItem\("is_unavailable"\)\?\.checked\)/);
    for (const name of ["AdminBadgeCreateSchema", "AdminBadgeUpdateSchema"]) {
        assert.equal(schemas[name].properties.is_legacy.type, "boolean");
        assert.equal(schemas[name].properties.is_unavailable.type, "boolean");
    }
});

test("v20 client uses native-positioned heading, native unavailable notice, selected-tab matching, and SVG icon fallback", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /function ensureDetailHeading/);
    assert.match(source, /textGroup\.insertBefore\(label, description\)/);
    assert.match(source, /function fillUnavailableNoticeText/);
    assert.match(source, /function selectedBadgeLabel/);
    assert.match(source, /selectedTab\?\.getAttribute\("aria-label"\)/);
    assert.match(source, /https:\/\/cdn\.discordapp\.com\/assets\/content\/\$\{tier\.icon\}/);
    assert.match(source, /attachNitroIconFallback/);
    assert.match(source, /width:24px!important;height:24px!important/s);
});

test("follow-up rarity migration restores Moderator Program Alumni to Mythic", () => {
    const source = fs.readFileSync("src/database/migration/postgres/1793441000000-RestoreModeratorProgramBadgeRarity.ts", "utf8");
    assert.match(source, /SET "rarity" = 'Mythic'/);
    assert.match(source, /moderator program alumni/);
    assert.match(source, /moderator programs alumni/);
});


test("client keeps native badge details when metadata is missing and reacts to selected-tab changes", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /if \(!hadPatched\) return/);
    assert.match(source, /restoreNativeAccessoryLine\(panel\)/);
    assert.match(source, /attributeFilter: \["aria-selected", "aria-label", "aria-controls"\]/);
    assert.match(source, /function applyNativeNitroGridIcons/);
    assert.match(source, /https:\/\/cdn\.discordapp\.com\/assets\/content\/\$\{tier\.icon\}/);
});

test("legacy label checkbox suppresses a stale Legacy Badge text field when unchecked", () => {
    const metadataRoute = fs.readFileSync("src/api/routes/badges/metadata.ts", "utf8");
    const mineRoute = fs.readFileSync("src/api/routes/users/@me/badges.ts", "utf8");
    assert.match(metadataRoute, /String\(badge\.detail_label\)\.trim\(\)\.toLowerCase\(\) !== "legacy badge"/);
    assert.match(mineRoute, /String\(badge\.detail_label\)\.trim\(\)\.toLowerCase\(\) !== "legacy badge"/);
});


test("badge details observer filters patch-owned mutations and does not watch image src or characterData", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /function relevantMutation\(mutation\)/);
    assert.match(source, /function scheduleEnhance\(\)/);
    assert.match(source, /requestAnimationFrame\(run\)/);
    assert.match(source, /patchOwnedSurfaceSelector/);
    assert.match(source, /attributeFilter: \["aria-selected", "aria-label", "aria-controls"\]/);
    assert.doesNotMatch(source, /characterData:\s*true/);
    assert.doesNotMatch(source, /attributeFilter: \["aria-selected", "aria-label", "aria-controls", "src"\]/);
});


test("Completed a Quest defaults to no rarity and None suppresses the chip", () => {
    const metadata = badgeMetadata("Completed a Quest");
    assert.equal(metadata.rarity, "None");
    assert.equal(resolveBadgeRarity("Completed a Quest", null), null);
    assert.equal(resolveBadgeRarity("Completed a Quest", "None"), null);
});

test("unavailable notices use only the persisted lifecycle flag and are de-duplicated", () => {
    const client = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.doesNotMatch(client, /is_unavailable:\s*true/);
    assert.match(client, /const unavailable = metadata\.is_unavailable === true/);
    assert.match(client, /notices\.filter\(\(node\) => node !== existing\)\.forEach\(\(node\) => node\.remove\(\)\)/);
    assert.match(client, /const signature = "v28:"/);

    const profileBadges = fs.readFileSync("src/api/util/utility/profileBadges.ts", "utf8");
    assert.doesNotMatch(profileBadges, /\.\.\.\(metadata\.notice \? \{ notice: metadata\.notice \} : \{\}\)/);
});

test("Pride badge detection includes pride icon filenames", () => {
    const client = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(client, /pride\[_-\]/i);
    assert.match(client, /if \(isPrideBadge\(panel, title\)\)/);
});

test("migration resets only stale Uncommon rarity on Completed a Quest", () => {
    const source = fs.readFileSync("src/database/migration/postgres/1793442000000-DefaultCompletedQuestRarityNone.ts", "utf8");
    assert.match(source, /SET "rarity" = 'None'/);
    assert.match(source, /lower\(trim\("description"\)\) = 'completed a quest'/);
    assert.match(source, /lower\(trim\(coalesce\("rarity", ''\)\)\) = 'uncommon'/);
});


test("unavailable notice is keyed only by saved flag, unique, and inside the description card", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /function badgeNoticePresentationMatches\(panel, metadata\)/);
    assert.match(source, /metadata\.is_unavailable === true/);
    assert.match(source, /if \(notices\.length !== 1\) return false/);
    assert.match(source, /if \(!card \|\| !card\.contains\(notice\)\) return false/);
    assert.match(source, /const existing = notices\.find\(\(node\) => node\.classList\.contains\("dawgcord-badge-notice"\)\)/);
    assert.match(source, /if \(card && !card\.contains\(existing\)\) card\.appendChild\(existing\)/);
    assert.match(source, /signature = "v28:"/);
});


test("badge metadata endpoint requires authentication", () => {
    const source = fs.readFileSync("src/api/routes/badges/metadata.ts", "utf8");
    assert.match(source, /authentication:\s*"required"/);
    assert.match(source, /req\.query\.name/);
    assert.match(source, /A badge name is required/);
    assert.match(source, /Badge metadata was not found/);
    assert.match(source, /Cache-Control.*no-store|set\("Cache-Control",\s*"no-store"\)/s);
});


test("badge metadata is refreshed after a short TTL so admin edits appear without app restart", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /const metadataTtlMs = 5000/);
    assert.match(source, /now - entry\.fetchedAt < metadataTtlMs/);
    assert.match(source, /entry\.attemptedAt/);
    assert.match(source, /loadMetadata\(currentSelectedBadgeName\(\)\)\.then\(scheduleEnhance\)/);
    assert.match(source, /signature = "v28:"/);
});


test("server metadata refreshes against immutable defaults rather than stale previous admin values", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /const localFallbacks = new Map\(\)/);
    assert.match(source, /localFallbacks\.set\(mapKey, fallback\)/);
    assert.match(source, /mergeMetadata\(localFallbacks\.get\(mapKey\), item\)/);
    assert.doesNotMatch(source, /items\.forEach\(addMetadata\)/);
});


test("v30 sends a parsed session token and requests one selected badge at a time", () => {
    const source = fs.readFileSync("assets/client_patches/80-dawgcord-badge-details.js", "utf8");
    assert.match(source, /JSON\.parse\(storedToken\)/);
    assert.match(source, /Authorization: token/);
    assert.match(source, /\?name=\$\{encodeURIComponent\(requestedName\)\}/);
    assert.match(source, /currentSelectedBadgeName/);
    assert.match(source, /metadataRequests = new Map/);
    assert.match(source, /signature = "v28:"/);
});

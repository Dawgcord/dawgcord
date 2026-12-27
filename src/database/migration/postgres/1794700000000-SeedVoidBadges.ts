import { MigrationInterface, QueryRunner } from "typeorm";

const TIERS = [
    ["eclipse", "Eclipse", 1],
    ["stardust", "Stardust", 1],
    ["meteorite", "Meteorite", 2],
    ["comet", "Comet", 2],
    ["pulsar", "Pulsar", 2],
    ["quasar", "Quasar", 3],
    ["aurora", "Aurora", 3],
    ["nebula", "Nebula", 3],
    ["nova", "Nova", 5],
    ["supernova", "Supernova", 5],
] as const;

export class SeedVoidBadges1794700000000 implements MigrationInterface {
    name = "SeedVoidBadges1794700000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        const existing: { icon: string }[] = await queryRunner.query(`SELECT "icon" FROM "badges" WHERE "icon" LIKE 'the_void_%'`);
        const rarity = { 1: "Common", 2: "Rare", 3: "Epic", 5: "Mythic" } as const;
        for (const [position, [key, name, level]] of TIERS.entries()) {
            const icon = `the_void_${key}`;
            if (existing.some((badge) => badge.icon === icon)) continue;
            await queryRunner.query(
                `INSERT INTO "badges" ("id", "description", "icon", "rarity", "detail_description", "detail_subtitle") VALUES ((((floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint - 1420070400000) << 22) + 200 + $1::bigint)::text, $2, $3, $4, $5, $6)`,
                [position, `The Void: ${name}`, icon, rarity[level], "Granted by staff. Only staff can grant this badge or change its level.", `Level ${position + 1} of ${TIERS.length}`],
            );
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const seeded: { id: string }[] = await queryRunner.query(`SELECT "id" FROM "badges" WHERE "icon" LIKE 'the_void_%'`);
        for (const { id } of seeded) {
            await queryRunner.query(`UPDATE "users" SET "badge_ids" = array_remove("badge_ids", $1::int8) WHERE $1::int8 = ANY("badge_ids")`, [id]);
            await queryRunner.query(`DELETE FROM "badges" WHERE "id" = $1`, [id]);
        }
    }
}

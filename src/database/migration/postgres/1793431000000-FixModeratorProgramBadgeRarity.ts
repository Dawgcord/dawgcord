import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The Moderator Program Alumni built-in rarity is Epic. Earlier badge-editor
 * defaults could persist Mythic for this badge and then override the built-in
 * metadata forever. Correct only that known stale value; preserve other admin
 * rarity choices and all other badge records.
 */
export class FixModeratorProgramBadgeRarity1793431000000 implements MigrationInterface {
    name = "FixModeratorProgramBadgeRarity1793431000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            UPDATE "badges"
            SET "rarity" = 'Epic'
            WHERE lower(btrim("description")) IN ('moderator programs alumni', 'moderator program alumni')
              AND lower(btrim(COALESCE("rarity", ''))) = 'mythic'
        `);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // Keep the corrected value on rollback: the old Mythic value was a stale
        // presentation override, and restoring it would recreate the reported bug.
    }
}

import type { MigrationInterface, QueryRunner } from "typeorm";

/** The earlier badge UI hotfix assigned Epic incorrectly; the Dawgcord/Discord reference is Mythic. */
export class RestoreModeratorProgramBadgeRarity1793441000000 implements MigrationInterface {
    name = "RestoreModeratorProgramBadgeRarity1793441000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            UPDATE "badges"
            SET "rarity" = 'Mythic'
            WHERE lower(trim("description")) IN ('moderator program alumni', 'moderator programs alumni')
              AND lower(trim(coalesce("rarity", ''))) = 'epic'
        `);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // Do not downgrade rarity metadata on rollback; it may have been edited afterward.
    }
}

import type { MigrationInterface, QueryRunner } from "typeorm";

/** Correct the old built-in Uncommon value to the intended no-rarity default. */
export class DefaultCompletedQuestRarityNone1793442000000 implements MigrationInterface {
    name = "DefaultCompletedQuestRarityNone1793442000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            UPDATE "badges"
            SET "rarity" = 'None'
            WHERE lower(trim("description")) = 'completed a quest'
              AND lower(trim(coalesce("rarity", ''))) = 'uncommon'
        `);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // Leave the explicit None value in place to avoid undoing an admin choice.
    }
}

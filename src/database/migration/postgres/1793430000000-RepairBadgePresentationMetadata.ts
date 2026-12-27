import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Repairs badge metadata columns that may be missing if an earlier patch's
 * migration ran without creating every column expected by the Badge entity.
 * Idempotent so it is safe whether zero, some, or all columns already exist.
 */
export class RepairBadgePresentationMetadata1793430000000 implements MigrationInterface {
    name = "RepairBadgePresentationMetadata1793430000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "detail_description" text`);
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "detail_subtitle" character varying(160)`);
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "rarity" character varying(32)`);
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "accessory_text" jsonb`);
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "detail_label" character varying(80)`);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // Intentionally retain these columns: some may have existed before
        // this repair migration, and dropping them could destroy badge metadata.
    }
}

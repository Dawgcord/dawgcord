import { MigrationInterface, QueryRunner } from "typeorm";

export class BadgePresentationMetadata1793420000000 implements MigrationInterface {
    name = "BadgePresentationMetadata1793420000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "detail_subtitle" character varying(160)`);
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "rarity" character varying(32)`);
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "accessory_text" jsonb`);
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "detail_label" character varying(80)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "badges" DROP COLUMN IF EXISTS "detail_label"`);
        await queryRunner.query(`ALTER TABLE "badges" DROP COLUMN IF EXISTS "accessory_text"`);
        await queryRunner.query(`ALTER TABLE "badges" DROP COLUMN IF EXISTS "rarity"`);
        await queryRunner.query(`ALTER TABLE "badges" DROP COLUMN IF EXISTS "detail_subtitle"`);
    }
}

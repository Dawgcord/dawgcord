import { MigrationInterface, QueryRunner } from "typeorm";

export class PushDeviceOptions1791980000000 implements MigrationInterface {
    name = "PushDeviceOptions1791980000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "push_devices" ADD COLUMN IF NOT EXISTS "options" jsonb`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "push_devices" DROP COLUMN IF EXISTS "options"`);
    }
}

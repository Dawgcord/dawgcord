import { MigrationInterface, QueryRunner } from "typeorm";

export class StatusMonitorThresholds1793460000000 implements MigrationInterface {
    name = "StatusMonitorThresholds1793460000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_accepted_status_codes" integer[] NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_failure_window" integer NOT NULL DEFAULT 5`);
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_failure_threshold" integer NOT NULL DEFAULT 60`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_failure_threshold"`);
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_failure_window"`);
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_accepted_status_codes"`);
    }
}

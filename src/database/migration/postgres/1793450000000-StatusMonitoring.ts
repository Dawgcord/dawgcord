import { MigrationInterface, QueryRunner } from "typeorm";

export class StatusMonitoring1793450000000 implements MigrationInterface {
    name = "StatusMonitoring1793450000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_url" text`);
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_enabled" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_labels" text[] NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_method" character varying NOT NULL DEFAULT 'GET'`);
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_interval_seconds" integer NOT NULL DEFAULT 60`);
        await queryRunner.query(`ALTER TABLE "status_components" ADD COLUMN "monitor_timeout_ms" integer NOT NULL DEFAULT 10000`);
        await queryRunner.query(
            `CREATE TABLE "status_component_checks" (
                "id" bigint NOT NULL,
                "component_id" bigint NOT NULL,
                "checked_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "status" character varying NOT NULL,
                "response_ms" double precision,
                "http_status" integer,
                "error" text,
                CONSTRAINT "PK_status_component_checks" PRIMARY KEY ("id"),
                CONSTRAINT "FK_status_component_checks_component" FOREIGN KEY ("component_id")
                    REFERENCES "status_components"("id") ON DELETE CASCADE
            )`,
        );
        await queryRunner.query(`CREATE INDEX "IDX_status_component_checks_component_checked" ON "status_component_checks" ("component_id", "checked_at" DESC)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_status_component_checks_component_checked"`);
        await queryRunner.query(`DROP TABLE "status_component_checks"`);
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_timeout_ms"`);
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_interval_seconds"`);
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_method"`);
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_labels"`);
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_enabled"`);
        await queryRunner.query(`ALTER TABLE "status_components" DROP COLUMN "monitor_url"`);
    }
}

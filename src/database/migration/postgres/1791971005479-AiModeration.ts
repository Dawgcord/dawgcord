/* SPDX-License-Identifier: AGPL-3.0-only */
import { MigrationInterface, QueryRunner } from "typeorm";

export class AiModeration1791971005479 implements MigrationInterface {
    name = "AiModeration1791971005479";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "ai_moderation_jobs" (
            "id" varchar(64) PRIMARY KEY, "message_id" varchar NOT NULL, "channel_id" varchar NOT NULL,
            "guild_id" varchar NOT NULL, "author_id" varchar, "snapshot" jsonb NOT NULL DEFAULT '{}',
            "state" varchar NOT NULL DEFAULT 'pending', "attempts" integer NOT NULL DEFAULT 0,
            "next_attempt_at" timestamptz NOT NULL DEFAULT now(), "created_at" timestamptz NOT NULL DEFAULT now(),
            "error_code" varchar, "report_id" varchar)`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_ai_moderation_due" ON "ai_moderation_jobs" ("state", "next_attempt_at")`);
        await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_reports_ai_revision" ON "reports" (("elements" ->> 'ai_revision')) WHERE "type" = 'ai_message'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_reports_ai_revision"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "ai_moderation_jobs"`);
    }
}

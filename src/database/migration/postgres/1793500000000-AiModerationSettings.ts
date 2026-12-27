/* SPDX-License-Identifier: AGPL-3.0-only */
import { MigrationInterface, QueryRunner } from "typeorm";

export class AiModerationSettings1793500000000 implements MigrationInterface {
    name = "AiModerationSettings1793500000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "ai_moderation_settings" (
            "id" varchar(32) PRIMARY KEY, "settings" jsonb NOT NULL DEFAULT '{}',
            "updated_at" timestamptz NOT NULL DEFAULT now(), "updated_by" varchar)`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "ai_moderation_guilds" (
            "guild_id" varchar PRIMARY KEY, "enabled" boolean NOT NULL DEFAULT true,
            "updated_at" timestamptz NOT NULL DEFAULT now(), "updated_by" varchar)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS "ai_moderation_guilds"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "ai_moderation_settings"`);
    }
}

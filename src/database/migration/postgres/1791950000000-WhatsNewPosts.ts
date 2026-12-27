import { MigrationInterface, QueryRunner } from "typeorm";

export class WhatsNewPosts1791950000000 implements MigrationInterface {
    name = "WhatsNewPosts1791950000000";

    async up(runner: QueryRunner): Promise<void> {
        await runner.query(`CREATE TABLE IF NOT EXISTS "whats_new_posts" (
            "id" bigint NOT NULL,
            "title" character varying(160) NOT NULL,
            "subtitle" character varying(240),
            "banner_url" character varying(2048),
            "body" text NOT NULL,
            "social_links" jsonb NOT NULL DEFAULT '[]'::jsonb,
            "published" boolean NOT NULL DEFAULT false,
            "created_by" bigint,
            "created_at" timestamp with time zone NOT NULL DEFAULT now(),
            "published_at" timestamp with time zone,
            CONSTRAINT "PK_whats_new_posts_id" PRIMARY KEY ("id")
        )`);
        await runner.query(`CREATE INDEX IF NOT EXISTS "IDX_whats_new_posts_published_date" ON "whats_new_posts" ("published", "published_at")`);
        await runner.query(`CREATE TABLE IF NOT EXISTS "whats_new_reads" (
            "post_id" bigint NOT NULL REFERENCES "whats_new_posts"("id") ON DELETE CASCADE,
            "user_id" bigint NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
            "read_at" timestamp with time zone NOT NULL DEFAULT now(),
            CONSTRAINT "PK_whats_new_reads" PRIMARY KEY ("post_id", "user_id")
        )`);
    }

    async down(runner: QueryRunner): Promise<void> {
        await runner.query(`DROP TABLE IF EXISTS "whats_new_reads"`);
        await runner.query(`DROP INDEX IF EXISTS "IDX_whats_new_posts_published_date"`);
        await runner.query(`DROP TABLE IF EXISTS "whats_new_posts"`);
    }
}

/* SPDX-License-Identifier: AGPL-3.0-only */
import { MigrationInterface, QueryRunner } from "typeorm";

export class WhiteboardBoards1793480215337 implements MigrationInterface {
    name = "WhiteboardBoards1793480215337";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `CREATE TABLE IF NOT EXISTS "whiteboard_boards" ("id" bigint NOT NULL, "channel_id" bigint NOT NULL, "creator_id" bigint, "name" character varying(100) NOT NULL, "items" jsonb NOT NULL DEFAULT '[]', "size" integer NOT NULL DEFAULT 0, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_whiteboard_boards_id" PRIMARY KEY ("id"), CONSTRAINT "FK_whiteboard_board_channel_id" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE NO ACTION)`,
        );
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_whiteboard_boards_channel_id" ON "whiteboard_boards" ("channel_id")`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_whiteboard_boards_updated_at" ON "whiteboard_boards" ("updated_at")`);
        await queryRunner.query(
            `CREATE TABLE IF NOT EXISTS "whiteboard_images" ("id" character varying(32) NOT NULL, "board_id" bigint NOT NULL, "user_id" bigint, "content_type" character varying(64) NOT NULL, "data" bytea NOT NULL, "size" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_whiteboard_images_id" PRIMARY KEY ("id"), CONSTRAINT "FK_whiteboard_image_board_id" FOREIGN KEY ("board_id") REFERENCES "whiteboard_boards"("id") ON DELETE CASCADE ON UPDATE NO ACTION)`,
        );
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_whiteboard_images_board_id" ON "whiteboard_images" ("board_id")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS "whiteboard_images"`);
        await queryRunner.query(`DROP TABLE IF EXISTS "whiteboard_boards"`);
    }
}

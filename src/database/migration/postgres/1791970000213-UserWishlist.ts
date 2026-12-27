import { MigrationInterface, QueryRunner } from "typeorm";

export class UserWishlist1791970000213 implements MigrationInterface {
    name = "UserWishlist1791970000213";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "wishlist" jsonb`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_users_wishlist_id" ON "users" (("wishlist"->>'id'))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_wishlist_id"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "wishlist"`);
    }
}

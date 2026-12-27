import type { MigrationInterface, QueryRunner } from "typeorm";

/** Adds explicit per-badge lifecycle controls for the directory detail card. */
export class BadgeLifecycleOptions1793440000000 implements MigrationInterface {
    name = "BadgeLifecycleOptions1793440000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "is_legacy" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "badges" ADD COLUMN IF NOT EXISTS "is_unavailable" boolean NOT NULL DEFAULT false`);

        // Preserve the presentation of known built-in legacy badges when upgrading.
        await queryRunner.query(`
            UPDATE "badges"
            SET "is_legacy" = true
            WHERE lower(trim("description")) IN (
                'early supporter', 'discord partner', 'dawgcord partner', 'partnered server owner',
                'moderator program alumni', 'moderator programs alumni', 'early verified bot developer',
                'bug hunter', 'gold bug hunter', 'hypesquad bravery', 'hypesquad brilliance',
                'hypesquad balance', 'hypesquad events'
            )
        `);
        await queryRunner.query(`
            UPDATE "badges"
            SET "is_unavailable" = true
            WHERE lower(trim("description")) IN (
                'early supporter', 'discord partner', 'dawgcord partner', 'partnered server owner',
                'moderator program alumni', 'moderator programs alumni', 'early verified bot developer',
                'hypesquad events'
            )
        `);

        // The Orb/Orbs presentation badge is cosmetic: remove stale pre-feature rarities.
        await queryRunner.query(`
            UPDATE "badges"
            SET "rarity" = 'None'
            WHERE lower(trim("description")) IN ('orb apprentice', 'orbs apprentice', 'orb appearance', 'orbs appearance')
        `);
    }

    public async down(_queryRunner: QueryRunner): Promise<void> {
        // Keep metadata fields on rollback to avoid data loss after admins have edited them.
    }
}

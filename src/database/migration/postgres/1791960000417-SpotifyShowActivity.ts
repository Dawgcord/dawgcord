import { MigrationInterface, QueryRunner } from "typeorm";

export class SpotifyShowActivity1791960000417 implements MigrationInterface {
    name = "SpotifyShowActivity1791960000417";

    async up(runner: QueryRunner): Promise<void> {
        await runner.query(`UPDATE "connected_accounts" SET "show_activity" = 1 WHERE "type" = 'spotify' AND "show_activity" = 0 AND "revoked" = false`);
    }

    async down(): Promise<void> {}
}

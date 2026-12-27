/* SPDX-License-Identifier: AGPL-3.0-only */
import { Column, Entity, PrimaryColumn } from "typeorm";
import { BaseClassWithoutId } from "./BaseClass";

/** The instance-wide AI moderation settings: one row, id "global". `settings` holds an AiModerationSettings. */
@Entity({ name: "ai_moderation_settings" })
export class AiModerationSettingsRow extends BaseClassWithoutId {
    @PrimaryColumn({ type: "varchar", length: 32 })
    id: string = "global";

    @Column({ type: "jsonb", default: {} })
    settings: Record<string, unknown> = {};

    @Column({ type: "timestamptz", default: () => "now()" })
    updated_at: Date = new Date();

    @Column({ type: "varchar", nullable: true })
    updated_by?: string | null;
}

/** A server where AI scanning was switched off or on by staff. A server without a row is scanned. */
@Entity({ name: "ai_moderation_guilds" })
export class AiModerationGuild extends BaseClassWithoutId {
    @PrimaryColumn({ type: "varchar" })
    guild_id: string;

    @Column({ type: "boolean", default: true })
    enabled: boolean = true;

    @Column({ type: "timestamptz", default: () => "now()" })
    updated_at: Date = new Date();

    @Column({ type: "varchar", nullable: true })
    updated_by?: string | null;
}

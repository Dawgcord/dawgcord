/* SPDX-License-Identifier: AGPL-3.0-only */
import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import { BaseClassWithoutId } from "./BaseClass";
import { ReportSnapshot } from "./Report";

@Entity({ name: "ai_moderation_jobs" })
@Index("IDX_ai_moderation_due", ["state", "next_attempt_at"])
export class AiModerationJob extends BaseClassWithoutId {
    @PrimaryColumn({ type: "varchar", length: 64 })
    id: string;

    @Column({ type: "varchar" })
    message_id: string;

    @Column({ type: "varchar" })
    channel_id: string;

    @Column({ type: "varchar" })
    guild_id: string;

    @Column({ type: "varchar", nullable: true })
    author_id?: string | null;

    @Column({ type: "jsonb", default: {} })
    snapshot: ReportSnapshot;

    @Column({ type: "varchar", default: "pending" })
    state: "pending" | "running" | "complete" | "failed" = "pending";

    @Column({ type: "int", default: 0 })
    attempts: number = 0;

    @Column({ type: "timestamptz", default: () => "now()" })
    next_attempt_at: Date = new Date();

    @Column({ type: "timestamptz", default: () => "now()" })
    created_at: Date = new Date();

    @Column({ type: "varchar", nullable: true })
    error_code?: string | null;

    @Column({ type: "varchar", nullable: true })
    report_id?: string | null;
}

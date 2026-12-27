import { Column, Entity, Index } from "typeorm";
import { BaseClass } from "./BaseClass";

export type StatusCheckState = "up" | "down";

@Entity({ name: "status_component_checks" })
@Index("IDX_status_component_checks_component_checked", ["component_id", "checked_at"])
export class StatusCheck extends BaseClass {
    @Column({ type: "bigint" })
    component_id: string;

    @Column({ type: "timestamptz", default: () => "now()" })
    checked_at: Date = new Date();

    @Column({ type: "varchar" })
    status: StatusCheckState;

    @Column({ type: "double precision", nullable: true })
    response_ms?: number | null;

    @Column({ type: "integer", nullable: true })
    http_status?: number | null;

    @Column({ type: "text", nullable: true })
    error?: string | null;
}

import { Column, Entity } from "typeorm";
import { BaseClass } from "./BaseClass";

export type StatusComponentStatus = "operational" | "degraded_performance" | "partial_outage" | "major_outage" | "under_maintenance";

@Entity({
    name: "status_components",
})
export class StatusComponent extends BaseClass {
    @Column()
    name: string;

    @Column({ type: "text", nullable: true })
    description?: string | null;

    @Column({ type: "varchar", default: "operational" })
    status: StatusComponentStatus = "operational";

    @Column({ default: 0 })
    position: number = 0;

    @Column({ type: "text", nullable: true })
    monitor_url?: string | null;

    @Column({ type: "boolean", default: false })
    monitor_enabled: boolean = false;

    @Column({ type: "text", array: true, default: () => "'{}'" })
    monitor_labels: string[] = [];

    @Column({ type: "varchar", default: "GET" })
    monitor_method: "GET" | "HEAD" = "GET";

    @Column({ type: "integer", default: 60 })
    monitor_interval_seconds: number = 60;

    @Column({ type: "integer", default: 10000 })
    monitor_timeout_ms: number = 10000;

    @Column({ type: "integer", array: true, default: () => "'{}'" })
    monitor_accepted_status_codes: number[] = [];

    @Column({ type: "integer", default: 5 })
    monitor_failure_window: number = 5;

    @Column({ type: "integer", default: 60 })
    monitor_failure_threshold: number = 60;

    @Column({ type: "timestamptz", default: () => "now()" })
    updated_at: Date = new Date();
}

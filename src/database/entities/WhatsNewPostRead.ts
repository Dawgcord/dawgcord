import { Column, Entity, PrimaryColumn } from "typeorm";
import { BaseClassWithoutId } from "./BaseClass";

@Entity({ name: "whats_new_reads" })
export class WhatsNewPostRead extends BaseClassWithoutId {
    @PrimaryColumn({ type: "int8" })
    post_id: string;

    @PrimaryColumn({ type: "int8" })
    user_id: string;

    @Column({ type: "timestamptz", default: () => "now()" })
    read_at: Date = new Date();
}

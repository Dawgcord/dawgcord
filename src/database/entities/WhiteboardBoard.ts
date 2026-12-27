/* SPDX-License-Identifier: AGPL-3.0-only */
import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import { BaseClassWithoutId } from "./BaseClass";
import { Channel } from "./Channel";

@Entity({ name: "whiteboard_boards" })
export class WhiteboardBoard extends BaseClassWithoutId {
    @PrimaryColumn({ type: "int8" })
    id: string;

    @Column({ type: "int8" })
    @Index("IDX_whiteboard_boards_channel_id")
    channel_id: string;

    @JoinColumn({ name: "channel_id", foreignKeyConstraintName: "FK_whiteboard_board_channel_id" })
    @ManyToOne(() => Channel, { onDelete: "CASCADE" })
    channel: Channel;

    @Column({ type: "int8", nullable: true })
    creator_id?: string | null;

    @Column({ type: "varchar", length: 100 })
    name: string;

    @Column({ type: "jsonb", default: [] })
    items: unknown[];

    @Column({ type: "int", default: 0 })
    size: number;

    @Column({ type: "timestamp with time zone", default: () => "now()" })
    created_at: Date;

    @Column({ type: "timestamp with time zone", default: () => "now()" })
    @Index("IDX_whiteboard_boards_updated_at")
    updated_at: Date;
}

@Entity({ name: "whiteboard_images" })
export class WhiteboardImage extends BaseClassWithoutId {
    @PrimaryColumn({ type: "varchar", length: 32 })
    id: string;

    @Column({ type: "int8" })
    @Index("IDX_whiteboard_images_board_id")
    board_id: string;

    @JoinColumn({ name: "board_id", foreignKeyConstraintName: "FK_whiteboard_image_board_id" })
    @ManyToOne(() => WhiteboardBoard, { onDelete: "CASCADE" })
    board: WhiteboardBoard;

    @Column({ type: "int8", nullable: true })
    user_id?: string | null;

    @Column({ type: "varchar", length: 64 })
    content_type: string;

    @Column({ type: "bytea" })
    data: Buffer;

    @Column({ type: "int" })
    size: number;

    @Column({ type: "timestamp with time zone", default: () => "now()" })
    created_at: Date;
}

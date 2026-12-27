import { Column, Entity, Index } from "typeorm";
import { BaseClass } from "./BaseClass";

export interface WhatsNewSocialLink {
    label: string;
    url: string;
}

@Entity({ name: "whats_new_posts" })
@Index("IDX_whats_new_posts_published_date", ["published", "published_at"])
export class WhatsNewPost extends BaseClass {
    @Column({ type: "varchar", length: 160 })
    title: string;

    @Column({ type: "varchar", length: 240, nullable: true })
    subtitle?: string | null;

    @Column({ type: "varchar", length: 2048, nullable: true })
    banner_url?: string | null;

    // Markdown, rendered as text and a small safe Markdown subset by the client.
    @Column({ type: "text" })
    body: string;

    @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
    social_links: WhatsNewSocialLink[] = [];

    @Column({ type: "boolean", default: false })
    published: boolean = false;

    @Column({ type: "int8", nullable: true })
    created_by?: string | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    created_at: Date = new Date();

    @Column({ type: "timestamptz", nullable: true })
    published_at?: Date | null;
}

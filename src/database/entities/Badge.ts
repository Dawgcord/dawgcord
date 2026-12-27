import { Column, Entity } from "typeorm";
import { BaseClassWithoutId } from "./BaseClass";

@Entity({
    name: "badges",
})
export class Badge extends BaseClassWithoutId {
    @Column({ primary: true })
    id: string;

    @Column()
    description: string;

    @Column()
    icon: string;

    @Column({ nullable: true })
    link?: string;

    /** Optional details-page description; blank uses built-in metadata. */
    @Column({ type: "text", nullable: true })
    detail_description?: string | null;

    /** Short subtitle displayed under the badge title in hover/detail UI. */
    @Column({ type: "varchar", length: 160, nullable: true })
    detail_subtitle?: string | null;

    /** Optional rarity label, e.g. Common, Rare, Epic, Legendary, Mythic. */
    @Column({ type: "varchar", length: 32, nullable: true })
    rarity?: string | null;

    /** Optional small accessory labels shown alongside the subtitle. */
    @Column({ type: "jsonb", nullable: true })
    accessory_text?: string[] | null;

    /** Optional label above the long description, e.g. Legacy Badge. */
    @Column({ type: "varchar", length: 80, nullable: true })
    detail_label?: string | null;

    /** Show the native-style Legacy Badge label above the description. */
    @Column({ type: "boolean", default: false })
    is_legacy: boolean;

    /** Show the native-style badge no longer available notice. */
    @Column({ type: "boolean", default: false })
    is_unavailable: boolean;
}

import { findGroupChildrenByChildId, NavContextMenuPatchCallback } from "@api/ContextMenu";
import definePlugin from "@utils/types";
import { Guild } from "@vencord/discord-types";
import { Menu, PermissionsBits, PermissionStore, React, RestAPI, showToast, useEffect, useState } from "@webpack/common";

import { FosscordAuthor } from "../fosscordCore/shared";

type ClydeStatus = { available: boolean; enabled: boolean; in_server: boolean; can_manage: boolean };

const statuses = new Map<string, ClydeStatus>();
const listeners = new Map<string, Set<() => void>>();

const notify = (guildId: string) => listeners.get(guildId)?.forEach((listener) => listener());

const clydeId = () => (window as { GLOBAL_ENV?: { CLYDE_USER_ID?: string | null } }).GLOBAL_ENV?.CLYDE_USER_ID ?? null;

const load = async (guildId: string) => {
    const { body } = (await RestAPI.get({ url: `/guilds/${guildId}/clyde` })) as { body: ClydeStatus };
    statuses.set(guildId, body);
    notify(guildId);
    return body;
};

const toggle = async (guildId: string) => {
    try {
        const current = statuses.get(guildId) ?? (await load(guildId));
        const { body } = (await RestAPI.patch({ url: `/guilds/${guildId}/clyde`, body: { enabled: !current.enabled } })) as { body: ClydeStatus };
        statuses.set(guildId, body);
        notify(guildId);
        showToast(body.enabled ? "Clyde is back in this server." : "Clyde left this server. He stays out until you turn him back on.", "success");
    } catch (error) {
        const message = (error as { body?: { message?: string } })?.body?.message;
        showToast(message || "Couldn't change Clyde for this server.", "failure");
    }
};

function ClydeLabel({ guildId }: { guildId: string }) {
    const [, rerender] = useState(0);
    useEffect(() => {
        const listener = () => rerender((n) => n + 1);
        if (!listeners.has(guildId)) listeners.set(guildId, new Set());
        listeners.get(guildId)!.add(listener);
        void load(guildId).catch(() => {});
        return () => void listeners.get(guildId)?.delete(listener);
    }, [guildId]);
    const status = statuses.get(guildId);
    if (!status) return <>Clyde</>;
    return <>{status.enabled ? "Turn Clyde off" : "Turn Clyde on"}</>;
}

const patch: NavContextMenuPatchCallback = (children, props: { guild?: Guild }) => {
    const { guild } = props;
    if (!guild || !clydeId() || !PermissionStore.can(PermissionsBits.MANAGE_GUILD, guild)) return;
    const group = findGroupChildrenByChildId("privacy", children);
    const item = <Menu.MenuItem id="fc-clyde-toggle" label={<ClydeLabel guildId={guild.id} />} action={() => void toggle(guild.id)} />;
    if (group) group.push(item);
    else children.push(<Menu.MenuGroup>{item}</Menu.MenuGroup>);
};

export default definePlugin({
    name: "FosscordClyde",
    description: "Lets server admins turn Clyde on or off from the server menu. Off makes Clyde leave until it is turned on again.",
    authors: [FosscordAuthor],
    required: true,

    contextMenus: {
        "guild-context": patch,
        "guild-header-popout": patch,
    },
});

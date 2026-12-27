import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import definePlugin from "@utils/types";
import { Guild, Message, User } from "@vencord/discord-types";
import { Menu, RestAPI } from "@webpack/common";

import { FosscordAuthor } from "../fosscordCore/shared";

type Access = Partial<Record<"users" | "guilds" | "reports", boolean>>;

let access: Access | null = null;
let checking: Promise<void> | null = null;

function checkAccess() {
    checking ??= RestAPI.get({ url: "/admin" })
        .then(({ body }) => {
            access = body?.access ?? null;
        })
        .catch(() => {
            access = null;
        });
    return checking;
}

const openAdmin = (hash: string) => window.open(`/admin/#/${hash}`, "_blank", "noopener");

function webSearch(text: string) {
    const query = text.trim().replace(/\s+/g, " ").slice(0, 500);
    if (query) window.open(`https://duckduckgo.com/?q=${encodeURIComponent(query)}`, "_blank", "noopener");
}

const selectedText = () => window.getSelection()?.toString().trim() ?? "";
const shorten = (text: string) => (text.length > 24 ? `${text.slice(0, 24)}…` : text);

function staffUserItems(user: User) {
    if (!access) return [];
    const items = [];
    if (access.users) items.push(<Menu.MenuItem id="fc-staff-open-user" key="user" label="Open in admin panel" action={() => openAdmin(`users/${user.id}`)} />);
    if (access.reports) items.push(<Menu.MenuItem id="fc-staff-user-reports" key="reports" label="Reports against this user" action={() => openAdmin(`reports/${user.id}`)} />);
    return items;
}

const userPatch: NavContextMenuPatchCallback = (children, props: { user?: User }) => {
    if (!props.user || props.user.bot) return;
    const items = staffUserItems(props.user);
    if (items.length) children.push(<Menu.MenuGroup key="fc-staff">{items}</Menu.MenuGroup>);
};

const messagePatch: NavContextMenuPatchCallback = (children, props: { message?: Message }) => {
    const items = [];
    const text = selectedText();
    if (text) items.push(<Menu.MenuItem id="fc-web-search" key="search" label={`Search the web for “${shorten(text)}”`} action={() => webSearch(text)} />);
    if (props.message?.author && !props.message.author.bot) items.push(...staffUserItems(props.message.author as User));
    if (items.length) children.push(<Menu.MenuGroup key="fc-staff-message">{items}</Menu.MenuGroup>);
};

const textareaPatch: NavContextMenuPatchCallback = (children) => {
    const text = selectedText();
    if (text) children.push(<Menu.MenuGroup key="fc-web-search"><Menu.MenuItem id="fc-web-search-input" label={`Search the web for “${shorten(text)}”`} action={() => webSearch(text)} /></Menu.MenuGroup>);
};

const guildPatch: NavContextMenuPatchCallback = (children, props: { guild?: Guild }) => {
    if (!props.guild || !access?.guilds) return;
    children.push(
        <Menu.MenuGroup key="fc-staff-guild">
            <Menu.MenuItem id="fc-staff-open-guild" label="Open server in admin panel" action={() => openAdmin(`guilds/${props.guild!.id}`)} />
        </Menu.MenuGroup>,
    );
};

export default definePlugin({
    name: "FosscordStaffTools",
    description: "Search the web for selected text, and for instance staff, open people and servers in the admin panel from their menus.",
    authors: [FosscordAuthor],
    required: true,

    start() {
        void checkAccess();
    },

    flux: {
        CONNECTION_OPEN() {
            checking = null;
            void checkAccess();
        },
    },

    contextMenus: {
        "user-context": userPatch,
        "user-profile-actions": userPatch,
        message: messagePatch,
        "textarea-context": textareaPatch,
        "guild-context": guildPatch,
        "guild-header-popout": guildPatch,
    },
});

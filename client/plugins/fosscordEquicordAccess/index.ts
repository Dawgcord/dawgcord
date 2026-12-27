import { EQUICORD_ACCESS_KEY } from "@utils/equicordAccess";
import definePlugin from "@utils/types";
import { RestAPI } from "@webpack/common";

import { FosscordAuthor } from "../fosscordCore/shared";

type Access = { staff_only: boolean; allowed: boolean };

const stored = () => {
    try {
        return localStorage.getItem(EQUICORD_ACCESS_KEY);
    } catch {
        return null;
    }
};

const store = (value: "staff" | "locked") => {
    try {
        localStorage.setItem(EQUICORD_ACCESS_KEY, value);
    } catch {}
};

export default definePlugin({
    name: "FosscordEquicordAccess",
    description: "Asks the instance whether this account may change Equicord, so the instance can keep Equicord's settings to its staff.",
    authors: [FosscordAuthor],
    required: true,

    async refresh() {
        const { body } = (await RestAPI.get({ url: "/users/@me/equicord-access" })) as { body: Access };
        const next = body.allowed ? "staff" : "locked";
        const previous = stored();
        store(next);
        if (body.staff_only && previous !== next && (previous === "staff" || next === "staff")) location.reload();
    },

    flux: {
        CONNECTION_OPEN() {
            void (this as unknown as { refresh(): Promise<void> }).refresh().catch(() => {});
        },
        LOGOUT() {
            store("locked");
        },
    },
});

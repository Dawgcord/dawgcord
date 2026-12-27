import { getUserSettingLazy } from "@api/UserSettings";
import definePlugin from "@utils/types";
import { ApplicationAssetUtils, FluxDispatcher, fetchApplicationsRPC } from "@webpack/common";
import { FosscordAuthor } from "../fosscordCore/shared";

type Activity = {
    application_id: string;
    name?: string;
    assets?: Record<string, string>;
    [key: string]: unknown;
};
type ActivityUpdate = { socketId: string; pid: number | null; activity: Activity | null };
type DesktopBridge = { isDesktop?: boolean; onActivity?: (listener: (update: ActivityUpdate) => void) => void };

const ShowCurrentGame = getUserSettingLazy<boolean>("status", "showCurrentGame");
const IMAGE_KEYS = ["large_image", "small_image"] as const;
const applications = new Map<string, Promise<{ name?: string } | undefined>>();
const latest = new Map<string, number>();
const shown = new Set<string>();
let active = false;
let subscribed = false;
let revision = 0;

const bridge = () => (window as unknown as { DawgcordDesktop?: DesktopBridge }).DawgcordDesktop;

function application(id: string) {
    if (!applications.has(id)) {
        const socket: { application?: { name?: string } } = {};
        applications.set(
            id,
            Promise.resolve(fetchApplicationsRPC(socket, id))
                .then(() => socket.application)
                .catch(() => undefined),
        );
    }
    return applications.get(id)!;
}

async function resolveAssets(activity: Activity) {
    const assets = activity.assets;
    if (!assets) return;
    const keys = IMAGE_KEYS.filter((key) => typeof assets[key] === "string" && !assets[key].startsWith("mp:"));
    if (!keys.length) return;
    try {
        const ids: (string | undefined)[] = await ApplicationAssetUtils.fetchAssetIds(
            activity.application_id,
            keys.map((key) => assets[key]),
        );
        keys.forEach((key, index) => {
            if (ids[index]) assets[key] = ids[index]!;
            else delete assets[key];
        });
    } catch {
        for (const key of keys) delete assets[key];
    }
}

function dispatch(socketId: string, pid: number | null, activity: Activity | null) {
    if (activity) shown.add(socketId);
    else shown.delete(socketId);
    FluxDispatcher.dispatch({ type: "LOCAL_ACTIVITY_UPDATE", socketId, pid, activity });
}

async function handle({ socketId, pid, activity }: ActivityUpdate) {
    if (!active || typeof socketId !== "string") return;
    const token = ++revision;
    latest.set(socketId, token);
    if (!activity) return dispatch(socketId, pid, null);
    if (socketId.startsWith("game-") && ShowCurrentGame?.getSetting() === false) return;
    const copy: Activity = { ...activity, ...(activity.assets && { assets: { ...activity.assets } }) };
    if (!copy.name) copy.name = (await application(copy.application_id))?.name ?? "a game";
    await resolveAssets(copy);
    if (latest.get(socketId) !== token || !active) return;
    dispatch(socketId, pid, copy);
}

export default definePlugin({
    name: "FosscordDesktopActivity",
    description: "Shows the games and Rich Presence the Dawgcord desktop app detects as your activity.",
    authors: [FosscordAuthor],
    required: true,
    start() {
        const desktop = bridge();
        if (!desktop?.isDesktop || typeof desktop.onActivity !== "function") return;
        active = true;
        if (subscribed) return;
        subscribed = true;
        desktop.onActivity((update) => void handle(update));
    },
    stop() {
        active = false;
        for (const socketId of [...shown]) dispatch(socketId, null, null);
    },
});

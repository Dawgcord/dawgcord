import definePlugin from "@utils/types";
import { FluxDispatcher, StreamerModeStore } from "@webpack/common";

import { FosscordAuthor } from "../fosscordCore/shared";

type Tools = { count?: number; names?: string[] };
type DesktopBridge = { isDesktop?: boolean; onStreamerTools?: (listener: (tools: Tools) => void) => void };
type StreamerMode = { enabled?: boolean; autoToggle?: boolean };

let active = false;
let subscribed = false;
let running = 0;
let turnedOn = false;

const bridge = () => (window as unknown as { DawgcordDesktop?: DesktopBridge }).DawgcordDesktop;
const store = () => StreamerModeStore as unknown as StreamerMode;

function setStreamerMode(value: boolean) {
    FluxDispatcher.dispatch({ type: "STREAMER_MODE_UPDATE", key: "enabled", value });
}

function update(tools: Tools) {
    const count = Math.max(0, Number(tools?.count) || 0);
    const before = running;
    running = count;
    if (!active || count === before) return;
    FluxDispatcher.dispatch({ type: "RUNNING_STREAMER_TOOLS_CHANGE", count });
    if (store().autoToggle === false) return;
    if (count > 0 && before === 0 && !store().enabled) {
        setStreamerMode(true);
        turnedOn = true;
    } else if (count === 0 && turnedOn) {
        turnedOn = false;
        if (store().enabled) setStreamerMode(false);
    }
}

export default definePlugin({
    name: "FosscordStreamerMode",
    description: "Turns Streamer Mode on while OBS or another streaming or recording program runs, in the Dawgcord desktop app.",
    authors: [FosscordAuthor],
    required: true,
    start() {
        const desktop = bridge();
        if (!desktop?.isDesktop || typeof desktop.onStreamerTools !== "function") return;
        active = true;
        if (subscribed) return;
        subscribed = true;
        desktop.onStreamerTools(update);
    },
    stop() {
        active = false;
        running = 0;
        if (turnedOn && store().enabled) setStreamerMode(false);
        turnedOn = false;
    },
});

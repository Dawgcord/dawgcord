import { GuildStore, NavigationRouter, React, RestAPI, useEffect, useState, useStateFromStores } from "@webpack/common";

type OfficialGuild = {
    id: string;
    name: string;
    icon: string | null;
    banner: string | null;
    splash: string | null;
    description: string | null;
    approximate_member_count: number;
    approximate_presence_count: number;
};

let cached: Promise<OfficialGuild | null> | null = null;

const loadOfficial = () =>
    (cached ??= RestAPI.get({ url: "/discovery/official" })
        .then((res: { body: { guild: OfficialGuild | null } }) => res.body.guild)
        .catch(() => {
            cached = null;
            return null;
        }));

const cdn = () => `${location.protocol}//${(window as { GLOBAL_ENV?: { CDN_HOST?: string } }).GLOBAL_ENV?.CDN_HOST || location.host}`;

const iconUrl = (guild: OfficialGuild) => (guild.icon ? `${cdn()}/icons/${guild.id}/${guild.icon}.${guild.icon.startsWith("a_") ? "gif" : "png"}?size=128` : null);

const backdropUrl = (guild: OfficialGuild) => {
    const hash = guild.splash ?? guild.banner;
    if (!hash) return null;
    return `${cdn()}/${guild.splash ? "discovery-splashes" : "banners"}/${guild.id}/${hash}.png?size=1024`;
};

const count = (value: number) => new Intl.NumberFormat(undefined, { notation: value >= 10_000 ? "compact" : "standard" }).format(value);

const waitForGuild = (id: string, timeout = 8000) =>
    new Promise<void>((resolve) => {
        const started = Date.now();
        const check = () => (GuildStore.getGuild(id) || Date.now() - started > timeout ? resolve() : setTimeout(check, 150));
        check();
    });

export function OfficialServerCard() {
    const [guild, setGuild] = useState<OfficialGuild | null>(null);
    const [state, setState] = useState<"idle" | "joining" | "failed">("idle");
    const joined = useStateFromStores([GuildStore], () => (guild ? GuildStore.getGuild(guild.id) != null : false));

    useEffect(() => {
        let alive = true;
        void loadOfficial().then((value) => alive && setGuild(value));
        return () => {
            alive = false;
        };
    }, []);

    if (!guild) return null;

    const open = async () => {
        if (joined) return NavigationRouter.transitionToGuild(guild.id);
        setState("joining");
        try {
            await RestAPI.put({ url: `/guilds/${guild.id}/members/@me` });
            await waitForGuild(guild.id);
            setState("idle");
            NavigationRouter.transitionToGuild(guild.id);
        } catch {
            setState("failed");
        }
    };

    const icon = iconUrl(guild);
    const backdrop = backdropUrl(guild);
    const label = joined ? "Open" : state === "joining" ? "Joining…" : state === "failed" ? "Try again" : "Join";

    return (
        <div className="fc-official" style={backdrop ? ({ "--fc-official-backdrop": `url("${backdrop}")` } as React.CSSProperties) : undefined}>
            <div className="fc-official-badge">
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                        fill="currentColor"
                        d="M12 1.5 14.6 4l3.6-.4.7 3.5 3.1 1.9-1.5 3.3 1.5 3.3-3.1 1.9-.7 3.5-3.6-.4L12 22.5 9.4 20l-3.6.4-.7-3.5L2 15l1.5-3.3L2 8.4 5.1 6.5l.7-3.5 3.6.4L12 1.5Zm-1.2 13.9 5.9-5.9-1.4-1.4-4.5 4.5-2.1-2.1-1.4 1.4 3.5 3.5Z"
                    />
                </svg>
                Official server
            </div>
            <button type="button" className="fc-official-body" onClick={open} disabled={state === "joining"}>
                {icon ? <img className="fc-official-icon" src={icon} alt="" /> : <div className="fc-official-icon fc-official-initial">{guild.name.slice(0, 1)}</div>}
                <div className="fc-official-text">
                    <div className="fc-official-name">{guild.name}</div>
                    {guild.description ? <div className="fc-official-description">{guild.description}</div> : null}
                    <div className="fc-official-stats">
                        <span className="fc-official-online" />
                        {count(guild.approximate_presence_count)} online
                        <span className="fc-official-dot" />
                        {count(guild.approximate_member_count)} members
                    </div>
                </div>
                <span className={`fc-official-action${joined ? " fc-official-joined" : ""}`}>{label}</span>
            </button>
        </div>
    );
}

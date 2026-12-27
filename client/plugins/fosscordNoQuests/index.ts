import definePlugin from "@utils/types";

import { FosscordAuthor, hideNotices, redirectHome } from "../fosscordCore/shared";

export default definePlugin({
    name: "FosscordNoQuests",
    description: "Hides Quest advertisements while leaving Orbs navigation visible (Orbs rewards require server support).",
    authors: [FosscordAuthor],
    required: true,

    redirectHome,

    patches: [
        hideNotices(["QUEST_APP_UPSELL", "QUESTS_PROGRESS_INTERRUPTION"]),
        {
            find: '"nitro-tab-group"',
            replacement: {
                match: /\(0,\i\.jsx\)\(\i,\{selected:\i\.startsWith\(\i\.\i\.QUEST_HOME\)\},"quests"\)/,
                replace: "null",
            },
        },
        {
            find: "QUEST_HOME_DEPRECATED,render:",
            replacement: {
                match: /(path:\i\.\i\.QUEST_HOME,render:)\i/,
                replace: "$1$self.redirectHome",
            },
        },
        {
            find: ".DISCOVERY_QUEST_TAB_CLICKED,{",
            replacement: {
                match: /(function \i\((\i)\)\{)(let\{tab:\i\}=\i,\i=\i\.\i\.useField\("selectedTab"\).{0,200}?case (\i\.GlobalDiscoveryTab)\.QUESTS:)/,
                replace: "$1if($2.tab===$4.QUESTS)return null;$3",
            },
        },
        {
            find: "topLevelRoute:!1})",
            replacement: {
                match: /(case (\i\.GlobalDiscoveryTab)\.SERVERS:return(\(0,\i\.jsx\)\(\i,\{\}\));.{0,80}?case \2\.QUESTS:return)\(0,\i\.jsx\)\(\i\.default,\{topLevelRoute:!1\}\)/,
                replace: "$1$3",
            },
        },
    ],
});

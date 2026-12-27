import definePlugin from "@utils/types";

import { FosscordAuthor } from "../fosscordCore/shared";
import { chooseQuality, remembered } from "./picker";

type Constraint = number | { ideal?: number; max?: number } | undefined;
type Quality = { width?: number; height?: number; framerate?: number; pixelCount?: number };
type Constraints = { width?: Constraint; height?: Constraint; frameRate?: Constraint };
type StreamParameter = {
    quality?: number;
    maxResolution?: { type: string; width: number; height: number };
    maxFrameRate?: number;
};

const constraintValue = (value: Constraint) => (typeof value === "number" ? value : (value?.ideal ?? value?.max));

export default definePlugin({
    name: "FosscordGoLive",
    description: "Streams Go Live at the resolution and frame rate picked for it, and tells viewers that quality.",
    authors: [FosscordAuthor],
    required: true,

    setPreset: null as null | ((settings: Record<string, unknown>) => void),
    presetCustom: null as unknown,

    desktopShim() {
        return !!(navigator.mediaDevices?.getDisplayMedia as { __dawgcordDesktop?: boolean } | undefined)?.__dawgcordDesktop;
    },

    async chooseShare(fallback: { width: number; height: number }) {
        if (this.desktopShim()) {
            const saved = remembered();
            return { ...fallback, frameRate: saved.fps };
        }
        const pick = await chooseQuality();
        if (!pick) return null;
        return pick.height ? { width: Math.round((pick.height * 16) / 9 / 2) * 2, height: pick.height, frameRate: pick.fps } : { frameRate: pick.fps };
    },

    lastPreset: "",

    shareStarted(constraints: { height?: number; frameRate?: number }) {
        const key = `${constraints.height ?? 0}:${constraints.frameRate ?? 30}`;
        if (key === this.lastPreset) return;
        this.lastPreset = key;
        this.setPreset?.({ preset: this.presetCustom, resolution: constraints.height ?? 0, frameRate: constraints.frameRate ?? 30, soundshareEnabled: true });
    },

    withQuality(quality: Quality, constraints: Constraints, track?: MediaStreamTrack) {
        const settings = (track?.getSettings?.() ?? {}) as { width?: number; height?: number; frameRate?: number };
        const height = constraintValue(constraints.height) ?? settings.height;
        const framerate = constraintValue(constraints.frameRate) ?? settings.frameRate;
        if (height) {
            const aspect = settings.width && settings.height && settings.width / settings.height < 4 ? settings.width / settings.height : 16 / 9;
            const asked = constraintValue(constraints.width);
            const width = asked && asked <= Math.ceil(height * aspect) + 2 ? asked : Math.round((height * aspect) / 2) * 2;
            quality.width = width;
            quality.height = height;
            if ("pixelCount" in quality) quality.pixelCount = width * height;
        }
        if (framerate) quality.framerate = Math.round(framerate);
        if (height || framerate) this.shareStarted({ height: height || undefined, frameRate: framerate ? Math.round(framerate) : undefined });
        if (track && (height || framerate))
            track
                .applyConstraints({
                    ...track.getConstraints(),
                    ...(height ? { height: { max: height }, width: { max: quality.width } } : {}),
                    ...(framerate ? { frameRate: { max: Math.round(framerate) } } : {}),
                })
                .catch(() => {});
    },

    syncStreamParameters(connection: { videoStreamParameters?: StreamParameter[] }, { width, height, framerate }: Quality) {
        if (!connection.videoStreamParameters) return;
        connection.videoStreamParameters = connection.videoStreamParameters.map((parameter) =>
            parameter.quality === 100
                ? {
                      ...parameter,
                      maxResolution: height ? { type: "fixed", width: width ?? Math.round((height / 9) * 16), height } : { type: "source", width: 0, height: 0 },
                      ...(framerate != null && { maxFrameRate: framerate }),
                  }
                : parameter,
        );
    },

    patches: [
        {
            find: ".getMediaEngine().getDesktopSource(",
            replacement: {
                match: /(\i)=\(0,\i\.\i\)\((\i\.\i)\.PRESET_CUSTOM,\i\.\i\.RESOLUTION_1080,(\i\.\i)\.FPS_30,[^;]{0,160}?\)\?(\{width:1920,height:1080\}:\{width:1280,height:720\});\(0,(\i\.\i)\)\(\{preset:\2\.PRESET_CUSTOM,resolution:\1\.height,frameRate:\3\.FPS_30,soundshareEnabled:!0\}\),(\i\.\i\.getMediaEngine\(\)\.getDesktopSource\(\1,!0\)\.then\(\i=>\{\(0,\i\.\i\)\(\i,\i,\{pid:null,sourceId:\i,sourceName:[^,]*?,analyticsLocations:\i\}\)\}\))/,
                replace:
                    "$1=null;$self.presetCustom=$2.PRESET_CUSTOM;$self.setPreset=$5;$self.chooseShare({width:1920,height:1080}).then($1=>{if(null==$1)return;(0,$5)({preset:$2.PRESET_CUSTOM,resolution:$1.height??0,frameRate:$1.frameRate,soundshareEnabled:!0});$6})",
            },
        },
        {
            find: "autoGainControl:!1},video:{",
            replacement: {
                match: /video:\{\.\.\.(\i),frameRate:30\}/,
                replace: "video:{frameRate:30,...$1}",
            },
        },
        {
            find: "setDesktopInput=",
            replacement: {
                match: /(let (\i)=(\i\.stream)\.getVideoTracks\(\)\[0\]\.getConstraints\(\),(\i)=\{width:.+?)(this\.videoQualityManager\.setGoliveQuality\(\{encode:\4,capture:\4,bitrateMax:\i\}\))/,
                replace: "$1$self.withQuality($4,$2,$3.getVideoTracks()[0]),$5,$self.syncStreamParameters(this,$4)",
            },
        },
    ],
});

/* SPDX-License-Identifier: AGPL-3.0-only */
import { Request, Response, Router } from "express";
import { route } from "@spacebar/api/middlewares";
import { Config, PACKAGE_APPS, PackageApp, packageArch, packageChannel, packageKinds, packagePlatform, packageRelease, releasesFolder, resolvePackage } from "@spacebar/util";

const router = Router({ mergeParams: true });

const downloadBase = (req: Request) => {
    const configured = (Config.get().general.frontPage || Config.get().general.serverName || "").replace(/\/+$/, "");
    if (/^https?:\/\//i.test(configured)) return `${configured}/download`;
    return `${req.protocol}://${req.get("host")}/download`;
};

const encodePath = (file: string) => file.split("/").map(encodeURIComponent).join("/");

const notFound = (res: Response, message: string) => res.status(404).set("Cache-Control", "no-cache").json({ message });

const APP_PLATFORMS: Record<PackageApp, string[]> = { desktop: ["win32", "darwin", "linux"], native: ["win32", "darwin", "linux"], android: ["android"], ios: ["ios"] };

router.get(
    ["/:app/:channel/:platform/:arch/:version", "/:app/:channel/:platform/:arch/:version/:kind"],
    route({ spacebarOnly: true, authentication: "never" }),
    (req: Request, res: Response) => {
        const params = req.params as Record<string, string | undefined>;
        const app = PACKAGE_APPS.find((name) => name === params.app);
        const channel = packageChannel(params.channel ?? "");
        const platform = packagePlatform(params.platform ?? "");
        const arch = packageArch(params.arch ?? "");
        const version = (params.version ?? "").toLowerCase();
        if (!app) return notFound(res, `Unknown app ${params.app}; use one of ${PACKAGE_APPS.join(", ")}`);
        if (!channel) return notFound(res, "Unknown channel; use stable or developer");
        if (!platform || !APP_PLATFORMS[app].includes(platform)) return notFound(res, `Unknown platform for ${app}; use one of ${APP_PLATFORMS[app].join(", ")}`);
        if (!arch) return notFound(res, "Unknown architecture; use x64, arm64 or universal");
        const release = packageRelease(releasesFolder(), app, channel);
        if (!release) return notFound(res, `Nothing is published for ${app} in the ${channel} channel`);
        const base = downloadBase(req);
        if (!params.kind) {
            const kinds = packageKinds(platform)
                .map((kind) => [kind, resolvePackage(releasesFolder(), release, platform, arch, version, kind)] as const)
                .filter(([, file]) => file);
            if (!kinds.length) return notFound(res, `No ${platform} ${arch} build of ${app} ${version} in the ${channel} channel`);
            return res.set("Cache-Control", "no-cache").json({
                app,
                channel,
                platform,
                arch,
                version: kinds[0][1]!.version,
                files: Object.fromEntries(kinds.map(([kind, file]) => [kind, { url: `${base}/${encodePath(file!.file)}`, size: file!.size, sha256: file!.sha256 }])),
            });
        }
        const kind = params.kind.toLowerCase();
        if (!packageKinds(platform).includes(kind)) return notFound(res, `Unknown kind for ${platform}; use one of ${packageKinds(platform).join(", ")}`);
        const file = resolvePackage(releasesFolder(), release, platform, arch, version, kind);
        if (!file) return notFound(res, `No ${kind} for ${platform} ${arch} of ${app} ${version} in the ${channel} channel`);
        res.set({ "Cache-Control": version === "latest" ? "no-cache" : "public, max-age=3600", "X-Dawgcord-Version": file.version, "X-Dawgcord-Channel": channel });
        res.redirect(302, `${base}/${encodePath(file.file)}`);
    },
);

export default router;

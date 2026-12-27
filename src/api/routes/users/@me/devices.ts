import { Router, Response, Request } from "express";
import { route } from "@spacebar/api/middlewares";
import { PushDevice } from "@spacebar/database";
import { FieldErrors, isPublicUrl } from "@spacebar/util";
import { PushDeviceSchema } from "@spacebar/schemas";
import { apnsEnabled, apnsProblem, fcmClientConfig, fcmProblem, sendFcm, sendMobilePush, vapidPublicKey } from "@spacebar/api/util";

const router = Router({ mergeParams: true });

const MAX_DEVICES = 20;

const invalid = (message: string) => FieldErrors({ token: { code: "BASE_TYPE_INVALID", message } });

async function parseWebPushToken(token: string) {
    let subscription: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
    try {
        subscription = JSON.parse(token);
    } catch {
        throw invalid("Expected a JSON push subscription.");
    }
    const { endpoint, keys } = subscription ?? {};
    if (typeof endpoint !== "string" || endpoint.length > 2048 || !(await isPublicUrl(endpoint, { httpsOnly: true })))
        throw invalid("The push endpoint must be a public https URL.");
    if (typeof keys?.p256dh !== "string" || typeof keys.auth !== "string") throw invalid("The push subscription has no keys.");
    const p256dh = Buffer.from(keys.p256dh, "base64url");
    const auth = Buffer.from(keys.auth, "base64url");
    if (p256dh.length !== 65 || p256dh[0] !== 4 || auth.length !== 16) throw invalid("The push subscription keys are malformed.");
    return {
        endpoint,
        keys: { p256dh: p256dh.toString("base64url"), auth: auth.toString("base64url") },
    };
}

router.get(
    "/web-push",
    route({
        responses: {
            200: {},
        },
    }),
    (req: Request, res: Response) => {
        const public_key = vapidPublicKey();
        res.json({ enabled: !!public_key, public_key });
    },
);

router.get(
    "/fcm",
    route({
        responses: {
            200: {},
        },
    }),
    (req: Request, res: Response) => {
        res.json(fcmClientConfig());
    },
);

router.post(
    "/fcm/test",
    route({
        responses: {
            200: {},
        },
    }),
    async (req: Request, res: Response) => {
        const problem = fcmProblem();
        const devices = await PushDevice.find({ where: { user_id: req.user_id, provider: "gcm" }, select: { id: true, token: true } });
        if (problem) return res.json({ devices: devices.length, delivered: 0, problem });
        let delivered = 0;
        let failure: string | null = null;
        for (const device of devices) {
            const result = await sendFcm(device.token, { kind: "test", title: "Push notifications work", body: "This is a test notification from your instance." }).catch(
                (e: Error) => {
                    failure = e.message;
                    return { status: 0, gone: false };
                },
            );
            if (result.gone) await PushDevice.delete({ id: device.id });
            else if (result.status >= 200 && result.status < 300) delivered++;
            else if (!failure) failure = `Firebase answered ${result.status}`;
        }
        res.json({ devices: devices.length, delivered, problem: devices.length === 0 ? "this device is not registered yet" : delivered ? null : failure });
    },
);

router.get(
    "/apns",
    route({
        responses: {
            200: {},
        },
    }),
    (req: Request, res: Response) => {
        res.json({ enabled: apnsEnabled(), problem: apnsProblem() });
    },
);

router.post(
    "/apns/test",
    route({
        responses: {
            200: {},
        },
    }),
    async (req: Request, res: Response) => {
        const problem = apnsProblem();
        const devices = await PushDevice.find({
            where: [
                { user_id: req.user_id, provider: "apns" },
                { user_id: req.user_id, provider: "apns_sandbox" },
            ],
        });
        if (problem) return res.json({ devices: devices.length, delivered: 0, problem });
        let delivered = 0;
        let failure: string | null = null;
        for (const device of devices) {
            const result = await sendMobilePush(device, { kind: "test", title: "Push notifications work", body: "This is a test notification from your instance." }).catch(
                (e: Error) => {
                    failure = e.message;
                    return { status: 0, gone: false, reason: undefined as string | undefined };
                },
            );
            if (result.gone) await PushDevice.delete({ id: device.id });
            else if (result.status >= 200 && result.status < 300) delivered++;
            else if (!failure) failure = `Apple answered ${result.status}${"reason" in result && result.reason ? ` ${result.reason}` : ""}`;
        }
        res.json({ devices: devices.length, delivered, problem: devices.length === 0 ? "this device is not registered yet" : delivered ? null : failure });
    },
);

router.post(
    "/",
    route({
        requestBody: "PushDeviceSchema",
        responses: {
            204: {},
            400: {
                body: "APIErrorResponse",
            },
        },
    }),
    async (req: Request, res: Response) => {
        const body = req.body as PushDeviceSchema;
        const provider = body.provider.toLowerCase();
        if (provider === "webpush" && !vapidPublicKey()) throw invalid("Web push is disabled on this instance.");
        const subscription = provider === "webpush" ? await parseWebPushToken(body.token) : null;
        const apns = provider === "apns" || provider === "apns_sandbox";
        if (apns && !/^[0-9a-f]{64,200}$/i.test(body.token)) throw invalid("Expected an APNs device token in hex.");
        if (apns && body.bundle_id && !/^[A-Za-z0-9.-]{1,155}$/.test(body.bundle_id))
            throw FieldErrors({ bundle_id: { code: "BASE_TYPE_INVALID", message: "Expected a bundle ID." } });
        const token = subscription?.endpoint ?? body.token;

        await PushDevice.delete({ provider, token });
        await PushDevice.create({
            user_id: req.user_id,
            session_id: req.session?.session_id ?? null,
            provider,
            token,
            keys: subscription?.keys ?? null,
            voip_provider: body.voip_provider ?? null,
            voip_token: body.voip_token ?? null,
            options:
                body.options || (apns && body.bundle_id)
                    ? {
                          ...Object.fromEntries(
                              (["reactions", "friend_requests", "friend_online"] as const).flatMap((key) =>
                                  typeof body.options?.[key] === "boolean" ? [[key, body.options[key]]] : [],
                              ),
                          ),
                          ...(apns && body.bundle_id ? { apns_topic: body.bundle_id } : {}),
                      }
                    : null,
        }).save();

        const stale = await PushDevice.find({
            where: { user_id: req.user_id },
            order: { created_at: "DESC" },
            skip: MAX_DEVICES,
            select: { id: true },
        });
        if (stale.length) await PushDevice.delete(stale.map((device) => device.id));

        res.sendStatus(204);
    },
);

router.delete(
    "/",
    route({
        requestBody: "PushDeviceSchema",
        responses: {
            204: {},
            400: {
                body: "APIErrorResponse",
            },
        },
    }),
    async (req: Request, res: Response) => {
        const body = req.body as PushDeviceSchema;
        const provider = body.provider.toLowerCase();
        const token = (() => {
            if (provider !== "webpush") return body.token;
            try {
                const endpoint = JSON.parse(body.token)?.endpoint;
                return typeof endpoint === "string" ? endpoint : body.token;
            } catch {
                return body.token;
            }
        })();
        await PushDevice.delete({ user_id: req.user_id, provider, token });
        res.sendStatus(204);
    },
);

export default router;

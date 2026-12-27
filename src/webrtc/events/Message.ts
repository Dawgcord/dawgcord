import { CLOSECODES } from "@spacebar/gateway";
import OPCodeHandlers from "../opcodes";
import { VoiceOPCodes, VoicePayload, WebRtcWebSocket } from "../util";

const MAX_QUEUED_COMMANDS = 32;

export async function onMessage(this: WebRtcWebSocket, buffer: Buffer, isBinary: boolean) {
    if (this.readyState !== 1) return;
    const now = Date.now();
    if (!this.commandWindow || now - this.commandWindow.start >= 10000) this.commandWindow = { start: now, count: 0 };
    if (++this.commandWindow.count > (this.user_id ? 200 : 10)) return this.close(4008, "Command rate exceeded");
    try {
        const data: VoicePayload = isBinary ? { op: buffer[0], d: buffer.subarray(1) } : JSON.parse(buffer.toString());
        if (!Number.isInteger(data?.op)) return this.close(CLOSECODES.Decode_error);
        if (![VoiceOPCodes.IDENTIFY, VoiceOPCodes.RESUME, VoiceOPCodes.HEARTBEAT].includes(data.op) && !this.user_id) return this.close(CLOSECODES.Not_authenticated);

        if (this.user_id && [VoiceOPCodes.IDENTIFY, VoiceOPCodes.RESUME].includes(data.op)) return this.close(4005, "Already authenticated");
        const OPCodeHandler = OPCodeHandlers[data.op];
        if (!OPCodeHandler) {
            return this.close(CLOSECODES.Unknown_opcode);
        }

        if (![VoiceOPCodes.HEARTBEAT, VoiceOPCodes.SPEAKING].includes(data.op as VoiceOPCodes)) {
            console.log(`[WebRTC] Opcode ${VoiceOPCodes[data.op]}`);
        }

        const heartbeat = data.op === VoiceOPCodes.HEARTBEAT;
        const run = async () => {
            if (this.readyState !== 1) return;
            if (!heartbeat) this.handlingCommand = true;
            try {
                await OPCodeHandler.call(this, data);
                if ([VoiceOPCodes.IDENTIFY, VoiceOPCodes.RESUME].includes(data.op) && this.user_id && this.readyState === 1) clearTimeout(this.authenticationTimeout);
            } finally {
                if (!heartbeat) this.handlingCommand = false;
            }
        };
        if (heartbeat) return await run();
        // Commands run one at a time in arrival order. Clients answer server messages (a DAVE key package right after
        // the external sender, which is sent while SELECT_PROTOCOL is still being handled) without waiting for the
        // previous command to finish, so queue them instead of dropping the connection.
        if ((this.queuedCommands ?? 0) >= MAX_QUEUED_COMMANDS) return this.close(4008, "Too many pending commands");
        this.queuedCommands = (this.queuedCommands ?? 0) + 1;
        const next = (this.commandQueue ?? Promise.resolve()).then(run);
        this.commandQueue = next.catch(() => undefined).finally(() => {
            this.queuedCommands = Math.max(0, (this.queuedCommands ?? 1) - 1);
        });
        await next;
    } catch (error) {
        console.error("[WebRTC] error", error);
        this.close(CLOSECODES.Decode_error);
    }
}

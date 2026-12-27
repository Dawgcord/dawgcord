import { WebRtcWebSocket } from "@spacebar/webrtc";
import { VoiceSessions } from "../util/VoiceSessions";

export async function onClose(this: WebRtcWebSocket, code: number, reason: string) {
    const closeReason = reason.toString();
    if (code === 4000 && closeReason === "Session resumed elsewhere") {
        console.log(`[WebRTC] old socket replaced by resumed session (user=${this.user_id ?? "unknown"}, session=${this.session_id ?? "unknown"})`);
    } else {
        console.log("[WebRTC] closed", code, closeReason, `user=${this.user_id ?? "unknown"}`, `session=${this.session_id ?? "unknown"}`);
    }
    clearTimeout(this.heartbeatTimeout);
    clearTimeout(this.readyTimeout);
    clearTimeout(this.authenticationTimeout);
    this.removeAllListeners();
    await VoiceSessions.onSocketClosed(this, code);
}

import { Config, FieldErrors, IpDataClient, isStaffAccount, loadStaffRoles } from "@spacebar/util";

export type IpReputationVerdict = { blocked: boolean; reason: string | null; checked: boolean; threats: string[]; asn: { asn: string | null; name: string | null; type: string | null } | null };

const clean = (values: string[] | undefined) => (values ?? []).map((value) => String(value).trim().toLowerCase()).filter(Boolean);
const normalizeAsn = (value: string) => value.toLowerCase().replace(/^as/, "");

export async function ipReputation(ip: string | undefined | null): Promise<IpReputationVerdict> {
    const empty: IpReputationVerdict = { blocked: false, reason: null, checked: false, threats: [], asn: null };
    if (!ip) return empty;
    const info = await IpDataClient.getIpInfo(ip).catch(() => null);
    if (!info) return empty;
    const { register } = Config.get();
    const threats = Object.entries(info.threat ?? {})
        .filter(([key, value]) => key.startsWith("is_") && value === true)
        .map(([key]) => key.slice(3));
    const asn = info.asn ? { asn: info.asn.asn ?? null, name: info.asn.name ?? null, type: info.asn.type ?? null } : null;
    const verdict: IpReputationVerdict = { ...empty, checked: true, threats, asn };
    const blockedThreats = threats.filter((threat) => clean(register.blockIpDataCoThreatTypes).includes(threat));
    if (blockedThreats.length) return { ...verdict, blocked: true, reason: `threat types ${blockedThreats.join(", ")}` };
    if (asn?.type && clean(register.blockAsnTypes).includes(asn.type.toLowerCase())) return { ...verdict, blocked: true, reason: `ASN type ${asn.type}` };
    if (asn?.asn && clean(register.blockAsns).map(normalizeAsn).includes(normalizeAsn(asn.asn))) return { ...verdict, blocked: true, reason: `ASN ${asn.asn} ${asn.name ?? ""}`.trim() };
    return verdict;
}

export async function assertLoginIpAllowed(ip: string | undefined | null, user: { id: string; rights?: string | bigint | number | null }) {
    const { login } = Config.get();
    if (!login.blockVpn) return;
    if (login.vpnStaffExempt !== false && isStaffAccount({ id: user.id, rights: user.rights ?? 0 }, await loadStaffRoles())) return;
    const verdict = await ipReputation(ip);
    if (!verdict.blocked) return;
    console.log(`[Login] ${ip} blocked for user ${user.id}: ${verdict.reason}`);
    const message = "Signing in through a VPN, proxy or hosting network isn't allowed on this instance. Turn off your VPN or proxy and try again.";
    throw FieldErrors({ login: { code: "VPN_BLOCKED", message }, password: { code: "VPN_BLOCKED", message } });
}

import { In, Not } from "typeorm";
import { RESOLVED_INCIDENT_STATES, StatusComponent, StatusComponentStatus, StatusIncident } from "@spacebar/database";
import { getCheckmateStatusSummary } from "./checkmateStatus";

const publicMonitorUrl = (value?: string | null) => {
    if (!value) return null;
    try {
        const target = new URL(value);
        target.username = "";
        target.password = "";
        target.search = "";
        target.hash = "";
        return target.href;
    } catch {
        return null;
    }
};

export function serializeComponent(component: StatusComponent, publicView = false) {
    return {
        id: component.id,
        name: component.name,
        description: component.description ?? null,
        status: component.status,
        position: component.position,
        updated_at: component.updated_at,
        monitor_url: publicView ? publicMonitorUrl(component.monitor_url) : (component.monitor_url ?? null),
        monitor_enabled: Boolean(component.monitor_enabled),
        monitor_labels: component.monitor_labels ?? [],
        monitor_method: component.monitor_method ?? "GET",
        monitor_interval_seconds: component.monitor_interval_seconds ?? 60,
        monitor_timeout_ms: component.monitor_timeout_ms ?? 10000,
    };
}

export function serializeIncident(incident: StatusIncident, components: StatusComponent[], publicView = false) {
    return {
        id: incident.id,
        name: incident.name,
        status: incident.status,
        impact: incident.impact,
        created_at: incident.created_at,
        updated_at: incident.updated_at,
        resolved_at: incident.resolved_at ?? null,
        scheduled_for: incident.scheduled_for ?? null,
        scheduled_until: incident.scheduled_until ?? null,
        components: components.filter((c) => incident.component_ids.includes(c.id)).map((component) => serializeComponent(component, publicView)),
        incident_updates: [...incident.updates].sort((a, b) => b.created_at.localeCompare(a.created_at)),
    };
}

/**
 * Public status is sourced from Checkmate, not from the retired local status tables.
 * This keeps the homepage, docs footer, app status endpoint and admin overview aligned
 * with the published Checkmate monitor list and its actual check history.
 */
export async function getStatusSummary() {
    return getCheckmateStatusSummary();
}

export async function setComponentsStatus(ids: string[], status: StatusComponentStatus) {
    if (!ids.length) return;
    await StatusComponent.update({ id: In(ids) }, { status, updated_at: new Date() });
}

// once an incident closes, put its components back to operational unless another open incident still covers them
export async function releaseComponents(incident: StatusIncident) {
    if (!incident.component_ids.length) return;
    const stillOpen = await StatusIncident.find({
        where: { status: Not(In(RESOLVED_INCIDENT_STATES)), id: Not(incident.id) },
        select: { id: true, component_ids: true },
    });
    const busy = new Set(stillOpen.flatMap((i) => i.component_ids));
    await setComponentsStatus(
        incident.component_ids.filter((id) => !busy.has(id)),
        "operational",
    );
}

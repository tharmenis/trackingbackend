import axios from "axios";
export class AlarmService {
    constructor(tokenProvider, config) {
        this.tokenProvider = tokenProvider;
        this.openRemoteUrl =
            config?.openRemoteUrl || process.env.OPENREMOTE_URL || "";
    }
    async fetchAlarms(realm, filters) {
        const token = await this.tokenProvider(realm);
        const url = `${this.openRemoteUrl}/api/${realm}/alarm`;
        const response = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` },
            params: {
                ...(filters?.status ? { status: filters.status } : {}),
                ...(filters?.severity ? { severity: filters.severity } : {}),
            },
        });
        return response.data.map((alarm) => this.parseAlarm(alarm));
    }
    async acknowledgeAlarm(id, realm) {
        return this.forwardAlarmAction(id, realm, "acknowledge");
    }
    async resolveAlarm(id, realm) {
        return this.forwardAlarmAction(id, realm, "resolve");
    }
    async forwardAlarmAction(id, realm, action) {
        const token = await this.tokenProvider(realm);
        const url = `${this.openRemoteUrl}/api/${realm}/alarm/${encodeURIComponent(id)}`;
        const status = action === "acknowledge" ? "ACKNOWLEDGED" : "RESOLVED";
        const currentAlarm = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` },
        });
        console.log(currentAlarm.data);
        const updatedAlarm = {
            ...currentAlarm.data,
            status,
        };
        const response = await axios.put(url, updatedAlarm, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    }
    parseAlarm(alarm) {
        const severityRaw = String(alarm.severity ?? "unknown").toUpperCase();
        const statusRaw = String(alarm.status ?? "unknown").toUpperCase();
        return {
            id: String(alarm.id),
            severity: severityRaw,
            status: statusRaw,
            title: String(alarm.title ?? alarm.message ?? alarm.id),
            description: this.stringOrNull(alarm.description ?? alarm.message),
            assignedUserId: this.extractAssignedUserId(alarm),
            raw: alarm,
        };
    }
    extractAssignedUserId(alarm) {
        const direct = alarm.assignedUserId ?? alarm.assigneeId;
        if (typeof direct === "string" && direct.length > 0) {
            return direct;
        }
        if (alarm.assignee &&
            typeof alarm.assignee.id === "string" &&
            alarm.assignee.id.length > 0) {
            return alarm.assignee.id;
        }
        return null;
    }
    stringOrNull(value) {
        if (typeof value === "string" && value.length > 0) {
            return value;
        }
        return null;
    }
}

import axios from "axios";
import { RealmRegistry } from "./realm-registry.js";
export class AlarmService {
    constructor(authService, config) {
        this.authService = authService;
        this.openRemoteUrl =
            config?.openRemoteUrl || process.env.OPENREMOTE_URL || "";
        this.realm = config?.realm || process.env.OPENREMOTE_REALM || "";
    }
    async fetchAlarms(filters) {
        const token = await this.authService.getToken();
        const url = `${this.openRemoteUrl}/api/${this.realm}/alarm`;
        const response = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` },
            params: {
                ...(filters?.status ? { status: filters.status } : {}),
                ...(filters?.severity ? { severity: filters.severity } : {}),
            },
        });
        return response.data.map((alarm) => this.parseAlarm(alarm));
    }
    async fetchAlarmsForRealm(realm, filters) {
        const token = await this.getRealmToken(realm);
        const url = `${this.openRemoteUrl}/api/${realm.realmName}/alarm`;
        const response = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` },
            params: {
                ...(filters?.status ? { status: filters.status } : {}),
                ...(filters?.severity ? { severity: filters.severity } : {}),
            },
        });
        return response.data.map((alarm) => this.parseAlarm(alarm));
    }
    async acknowledgeAlarm(id) {
        return this.forwardAlarmAction(id, "acknowledge");
    }
    async acknowledgeAlarmForRealm(id, realm, userIdentity) {
        console.info("Acknowledge alarm request", { alarmId: id, realm: realm.realmName, userIdentity });
        return this.forwardAlarmActionForRealm(id, "acknowledge", realm, userIdentity);
    }
    async resolveAlarm(id) {
        return this.forwardAlarmAction(id, "resolve");
    }
    async resolveAlarmForRealm(id, realm, userIdentity) {
        console.info("Resolve alarm request", { alarmId: id, realm: realm.realmName, userIdentity });
        return this.forwardAlarmActionForRealm(id, "resolve", realm, userIdentity);
    }
    async forwardAlarmAction(id, action) {
        const token = await this.authService.getToken();
        const url = `${this.openRemoteUrl}/api/${this.realm}/alarm/${encodeURIComponent(id)}`;
        const status = action === "acknowledge" ? "ACKNOWLEDGED" : "RESOLVED";
        const currentAlarm = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` },
        });
        console.log(currentAlarm.data);
        const updatedAlarm = {
            ...currentAlarm.data,
            status: action === "acknowledge" ? "ACKNOWLEDGED" : "RESOLVED",
        };
        const response = await axios.put(url, updatedAlarm, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    }
    async forwardAlarmActionForRealm(id, action, realm, userIdentity) {
        const token = await this.getRealmToken(realm);
        const url = `${this.openRemoteUrl}/api/${realm.realmName}/alarm/${encodeURIComponent(id)}`;
        const status = action === "acknowledge" ? "ACKNOWLEDGED" : "RESOLVED";
        const currentAlarm = await axios.get(url, {
            headers: { Authorization: `Bearer ${token}` },
        });
        console.info("Alarm attribution", { alarmId: id, realm: realm.realmName, userIdentity, action });
        const updatedAlarm = {
            ...currentAlarm.data,
            status,
        };
        const response = await axios.put(url, updatedAlarm, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
    }
    async getRealmToken(realm) {
        const masterKey = process.env.MASTER_ENCRYPTION_KEY;
        if (!masterKey) {
            throw new Error("MASTER_ENCRYPTION_KEY is required to decrypt service account credentials");
        }
        const clientSecret = RealmRegistry.decryptSecret(realm.serviceAccountSecretEnc, masterKey);
        return this.authService.getTokenFor({
            openRemoteUrl: this.openRemoteUrl,
            realm: realm.realmName,
            clientId: realm.serviceAccountClientId,
            clientSecret,
        });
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

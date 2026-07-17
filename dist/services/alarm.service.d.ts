import { AuthService } from "./auth.service.js";
import { Alarm, AlarmSeverity, AlarmStatus } from "../types.js";
import { type RealmRecord } from "./realm-registry.js";
export declare class AlarmService {
    private readonly authService;
    private readonly openRemoteUrl;
    private readonly realm;
    constructor(authService: AuthService, config?: {
        openRemoteUrl: string;
        realm: string;
    });
    fetchAlarms(filters?: {
        status?: AlarmStatus | string;
        severity?: AlarmSeverity | string;
    }): Promise<Alarm[]>;
    fetchAlarmsForRealm(realm: RealmRecord, filters?: {
        status?: AlarmStatus | string;
        severity?: AlarmSeverity | string;
    }): Promise<Alarm[]>;
    acknowledgeAlarm(id: string): Promise<unknown>;
    acknowledgeAlarmForRealm(id: string, realm: RealmRecord, userIdentity: string): Promise<unknown>;
    resolveAlarm(id: string): Promise<unknown>;
    resolveAlarmForRealm(id: string, realm: RealmRecord, userIdentity: string): Promise<unknown>;
    private forwardAlarmAction;
    private forwardAlarmActionForRealm;
    private getRealmToken;
    private parseAlarm;
    private extractAssignedUserId;
    private stringOrNull;
}

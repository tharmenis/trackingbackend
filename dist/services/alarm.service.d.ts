import { Alarm, AlarmSeverity, AlarmStatus } from "../types.js";
export declare class AlarmService {
    private readonly tokenProvider;
    private readonly openRemoteUrl;
    constructor(tokenProvider: (realm: string) => Promise<string>, config?: {
        openRemoteUrl: string;
    });
    fetchAlarms(realm: string, filters?: {
        status?: AlarmStatus | string;
        severity?: AlarmSeverity | string;
    }): Promise<Alarm[]>;
    acknowledgeAlarm(id: string, realm: string): Promise<unknown>;
    resolveAlarm(id: string, realm: string): Promise<unknown>;
    private forwardAlarmAction;
    private parseAlarm;
    private extractAssignedUserId;
    private stringOrNull;
}

import axios from "axios";
import { Alarm, AlarmSeverity, AlarmStatus } from "../types.js";

interface OpenRemoteAlarm {
  id: string;
  severity?: string;
  status?: string;
  title?: string;
  message?: string;
  description?: string;
  assigneeId?: string;
  assignedUserId?: string;
  assignee?: { id?: string; username?: string };
  [key: string]: unknown;
}

export class AlarmService {
  private readonly openRemoteUrl: string;

  constructor(
    private readonly tokenProvider: (realm: string) => Promise<string>,
    config?: { openRemoteUrl: string },
  ) {
    this.openRemoteUrl =
      config?.openRemoteUrl || process.env.OPENREMOTE_URL || "";
  }

  async fetchAlarms(
    realm: string,
    filters?: {
      status?: AlarmStatus | string;
      severity?: AlarmSeverity | string;
    },
  ): Promise<Alarm[]> {
    const token = await this.tokenProvider(realm);
    const url = `${this.openRemoteUrl}/api/${realm}/alarm`;

    const response = await axios.get<OpenRemoteAlarm[]>(url, {
      headers: { Authorization: `Bearer ${token}` },
      params: {
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.severity ? { severity: filters.severity } : {}),
      },
    });

    return response.data.map((alarm) => this.parseAlarm(alarm));
  }

  async acknowledgeAlarm(id: string, realm: string): Promise<unknown> {
    return this.forwardAlarmAction(id, realm, "acknowledge");
  }

  async resolveAlarm(id: string, realm: string): Promise<unknown> {
    return this.forwardAlarmAction(id, realm, "resolve");
  }

  private async forwardAlarmAction(
    id: string,
    realm: string,
    action: "acknowledge" | "resolve",
  ): Promise<unknown> {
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

  private parseAlarm(alarm: OpenRemoteAlarm): Alarm {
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

  private extractAssignedUserId(alarm: OpenRemoteAlarm): string | null {
    const direct = alarm.assignedUserId ?? alarm.assigneeId;
    if (typeof direct === "string" && direct.length > 0) {
      return direct;
    }

    if (
      alarm.assignee &&
      typeof alarm.assignee.id === "string" &&
      alarm.assignee.id.length > 0
    ) {
      return alarm.assignee.id;
    }

    return null;
  }

  private stringOrNull(value: unknown): string | null {
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
    return null;
  }
}

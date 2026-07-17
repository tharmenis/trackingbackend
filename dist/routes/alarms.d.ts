import { Router } from "express";
import { AlarmService } from "../services/alarm.service.js";
import { RealmRegistry } from "../services/realm-registry.js";
export declare function createAlarmsRouter(alarmService: AlarmService, registry: RealmRegistry): Router;

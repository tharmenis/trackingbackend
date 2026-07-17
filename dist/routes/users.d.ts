import { Router } from "express";
import { PushTokenStore } from "../services/push-token.store.js";
import { RealmRegistry } from "../services/realm-registry.js";
export declare function createUsersRouter(pushTokenStore: PushTokenStore, registry: RealmRegistry): Router;

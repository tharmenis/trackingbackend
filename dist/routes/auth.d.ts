import { Router } from "express";
import type { RealmRegistry } from "../services/realm-registry.js";
export declare function createAuthRouter(registry: RealmRegistry): Router;
export default createAuthRouter;

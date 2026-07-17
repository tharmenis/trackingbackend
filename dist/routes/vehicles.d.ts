import { Router } from "express";
import { AssetService } from "../services/asset.service.js";
import { RealmRegistry } from "../services/realm-registry.js";
export declare function createVehiclesRouter(assetService: AssetService, registry: RealmRegistry): Router;

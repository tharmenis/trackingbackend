import { Router } from "express";
import { AssetService } from "../services/asset.service.js";
import { ServiceAccountTokenService } from "../services/auth/service-account-token.service.js";
export declare function createVehiclesRouter(assetService: AssetService, serviceAccountTokenService: ServiceAccountTokenService): Router;
